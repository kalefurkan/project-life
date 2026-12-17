using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace ProjectLife.Net
{
    /// <summary>
    /// Sends the player's walking to the server as 60 Hz steps (at most 12 per message) and predicts the result locally so
    /// the own character reacts at once. The server stays the authority: every "ack" carries where it really put the
    /// character after input #seq; we start from that spot and replay the inputs it has not answered yet (reconciliation).
    /// Prediction ignores walls, so the server may correct it; the view then glides to the corrected spot.
    /// </summary>
    public class WalkController : MonoBehaviour
    {
        static float WalkSpeed => GameConfig.Data.walkSpeed;   // from the server's own config (exported)
        static float RunSpeed => GameConfig.Data.runSpeed;

        public Colyseus.Room<CityState> room;
        public string selfId;
        public Vector2? moveOverride;      // tests and replays
        public bool sprint;
        public bool predict = true;
        public float simulatedRoundTripSeconds;   // test aid: holds our messages back to mimic a slow connection

        int seq;
        float owed;                        // fraction of a 60 Hz tick still owed
        bool subscribed;
        readonly List<Pending> pending = new();
        readonly Queue<(float due, InputMessage msg)> delayed = new();
        Vector2 predicted; bool hasPrediction;

        struct Pending { public long seq; public double[][] ticks; public bool sprint; }

        public int AcksSeen { get; private set; }
        public float LargestCorrection { get; private set; }
        public int PendingCount => pending.Count;
        /// <summary>Predicted position in Unity coordinates, or null while we have none (or prediction is off).</summary>
        public bool Driving { get; private set; }
        public string LastVehicleProblem { get; private set; }
        public int VehicleAnswers { get; private set; }
        public Vector3? PredictedPosition => predict && hasPrediction && !Driving ? Coordinates.ToUnity(predicted.x, predicted.y, 1f) : null;

        public Vector2 ReadMove()
        {
            if (moveOverride.HasValue) return moveOverride.Value;
            if (TouchStick.Held) { sprint = TouchStick.Value.magnitude > .92f; return TouchStick.Value; }
            var k = Keyboard.current;
            if (k == null || HudView.TypingInChat) return Vector2.zero;   // typing a chat message is not walking
            float x = (k.dKey.isPressed || k.rightArrowKey.isPressed ? 1 : 0) - (k.aKey.isPressed || k.leftArrowKey.isPressed ? 1 : 0);
            float y = (k.wKey.isPressed || k.upArrowKey.isPressed ? 1 : 0) - (k.sKey.isPressed || k.downArrowKey.isPressed ? 1 : 0);
            sprint = k.leftShiftKey.isPressed;
            return Vector2.ClampMagnitude(new Vector2(x, y), 1f);
        }

        static Vector2 Step(Vector2 from, double[] tick, bool run)
        {
            var d = new Vector2((float)tick[0], (float)tick[1]);
            if (d.sqrMagnitude > 1f) d.Normalize();
            return from + d * ((run ? RunSpeed : WalkSpeed) / 60f);
        }

        string lastZone;
        public string LastTravelProblem { get; private set; }
        public int TravelAnswers { get; private set; }

        void Subscribe()
        {
            subscribed = true;
            room.OnMessage<AckMessage>("ack", OnAck);
            room.OnMessage<VehicleAnswer>("vehicle", v => { LastVehicleProblem = v.problem; VehicleAnswers++; });
            room.OnMessage<TravelMessage>("travel", t => { LastTravelProblem = t.problem; TravelAnswers++; });
        }

        /// <summary>Take a rental from a garage (model), enter a vehicle standing nearby (vehicleId), or leave it. The server decides.</summary>
        public void Vehicle(string action, string model = null, string vehicleId = null, string garage = null)
        {
            var players = room?.State?.players;
            if (players == null || !players.TryGetValue(selfId, out var self) || self == null) return;
            _ = room.Send("vehicle", new VehicleMessage { seq = ++seq, action = action, model = model, vehicleId = vehicleId, garage = garage }.ToMap());
        }

        public Vector2 driveOverride;   // (steer, gas) for tests; only used with moveOverride set

        /// <summary>Asks the server to change place (door, gate, metro, taxi). The server decides; the zone change arrives in the state.</summary>
        public void Travel(PortalWay way)
        {
            var players = room?.State?.players;
            if (players == null || !players.TryGetValue(selfId, out var self) || self == null) return;
            _ = room.Send("portal", new PortalMessage { seq = ++seq, zone = self.zone, way = way }.ToMap());
        }

        void OnAck(AckMessage ack)
        {
            AcksSeen++;
            pending.RemoveAll(p => p.seq <= ack.seq);
            var before = predicted;
            var pos = new Vector2((float)ack.x, (float)ack.z);
            foreach (var p in pending) foreach (var t in p.ticks) pos = Step(pos, t, p.sprint);
            if (hasPrediction) LargestCorrection = Mathf.Max(LargestCorrection, Vector2.Distance(before, pos));
            predicted = pos; hasPrediction = true;
        }

        void Update()
        {
            var players = room?.State?.players;
            if (players == null || !players.TryGetValue(selfId, out var self) || self == null) return;
            if (!subscribed) Subscribe();
            if (lastZone != self.zone) { lastZone = self.zone; hasPrediction = false; pending.Clear(); delayed.Clear(); owed = 0; }   // new place: start from the server's spot
            if (!hasPrediction) { predicted = new Vector2((float)self.x, (float)self.z); hasPrediction = true; }

            while (delayed.Count > 0 && delayed.Peek().due <= Time.realtimeSinceStartup)
                _ = room.Send("input", delayed.Dequeue().msg.ToMap());

            owed += Time.deltaTime * 60f;
            // The room accepts at most 45 messages a second per connection: send in batches of >= 2 steps (about 30 a second).
            int n = Mathf.Min(12, Mathf.FloorToInt(owed));
            if (n < 2) return;
            owed -= n; if (owed > 2) owed = 0;
            var m = ReadMove();
            Driving = !string.IsNullOrEmpty(self.vehicle) && room.State.vehicles != null && room.State.vehicles.TryGetValue(self.vehicle, out var ride) && ride != null && ride.driver == selfId;
            if (Driving)
            {
                // Steering/gas: A/D steer (right = +1), W/S gas. No local prediction while driving: the car is drawn from the server state.
                var dticks = new double[n][];
                for (int i = 0; i < n; i++) dticks[i] = new[] { (double)m.y, (double)m.x };
                var dmsg = new InputMessage { seq = ++seq, zone = self.zone, sprint = false, riding = false, drive = true, ticks = dticks };
                if (simulatedRoundTripSeconds > 0) delayed.Enqueue((Time.realtimeSinceStartup + simulatedRoundTripSeconds, dmsg));
                else _ = room.Send("input", dmsg.ToMap());
                hasPrediction = false; pending.Clear();
                return;
            }
            // Screen right (+x Unity) is -x on the server (mirror, see Coordinates).
            var ticks = new double[n][];
            for (int i = 0; i < n; i++) ticks[i] = new[] { (double)-m.x, (double)m.y };
            var msg = new InputMessage { seq = ++seq, zone = self.zone, sprint = sprint, riding = false, ticks = ticks };
            pending.Add(new Pending { seq = msg.seq, ticks = ticks, sprint = sprint });
            foreach (var t in ticks) predicted = Step(predicted, t, sprint);
            if (simulatedRoundTripSeconds > 0) delayed.Enqueue((Time.realtimeSinceStartup + simulatedRoundTripSeconds, msg));
            else _ = room.Send("input", msg.ToMap());
        }
    }
}
