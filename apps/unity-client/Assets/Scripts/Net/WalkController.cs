using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace ProjectLife.Net
{
    /// <summary>
    /// Sends the player's walking to the server as 60 Hz steps (at most 12 per message) and never moves anything itself:
    /// the body on screen follows the server position (see CityView). Prediction/reconciliation is a later step.
    /// </summary>
    public class WalkController : MonoBehaviour
    {
        public Colyseus.Room<CityState> room;
        public string selfId;
        public Vector2? moveOverride;      // tests and replays
        public bool sprint;
        int seq;
        float owed;                        // fraction of a 60 Hz tick still owed

        Vector2 ReadMove()
        {
            if (moveOverride.HasValue) return moveOverride.Value;
            var k = Keyboard.current;
            if (k == null) return Vector2.zero;
            float x = (k.dKey.isPressed || k.rightArrowKey.isPressed ? 1 : 0) - (k.aKey.isPressed || k.leftArrowKey.isPressed ? 1 : 0);
            float y = (k.wKey.isPressed || k.upArrowKey.isPressed ? 1 : 0) - (k.sKey.isPressed || k.downArrowKey.isPressed ? 1 : 0);
            sprint = k.leftShiftKey.isPressed;
            return Vector2.ClampMagnitude(new Vector2(x, y), 1f);
        }

        void Update()
        {
            var me = room?.State?.players;
            if (me == null || !me.TryGetValue(selfId, out var self) || self == null) return;
            owed += Time.deltaTime * 60f;
            int n = Mathf.Min(12, Mathf.FloorToInt(owed));
            if (n <= 0) return;
            owed -= n; if (owed > 2) owed = 0;
            var m = ReadMove();
            // Screen right (+x Unity) is -x on the server (mirror, see Coordinates).
            var ticks = new List<object>(n);
            for (int i = 0; i < n; i++) ticks.Add(new object[] { (double)-m.x, (double)m.y });
            _ = room.Send("input", new Dictionary<string, object> { { "seq", ++seq }, { "zone", self.zone }, { "sprint", sprint }, { "riding", false }, { "ticks", ticks } });
        }
    }
}
