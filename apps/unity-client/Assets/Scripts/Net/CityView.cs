using System.Collections.Generic;
using Colyseus;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// Draws the characters and vehicles the server tells us about. The view never decides anything; it only follows server positions.
    /// </summary>
    public class CityView : MonoBehaviour
    {
        public float smoothing = 12f;
        /// <summary>The own character may be drawn from a local prediction instead of the server position.</summary>
        public WalkController walker;
        Room<CityState> room;
        string selfId;
        readonly Dictionary<string, GameObject> bodies = new();
        readonly Dictionary<string, Vector3> targets = new();
        readonly Dictionary<string, GameObject> carBodies = new();
        readonly Dictionary<string, string> bodyZone = new();   // a body that changes place jumps instead of gliding across the map
        /// <summary>Set by the bootstrap: pavements stand a little higher than the street.</summary>
        public WorldImporter world;
        public IReadOnlyDictionary<string, GameObject> CarBodies => carBodies;

        public IReadOnlyDictionary<string, GameObject> Bodies => bodies;

        public void Attach(Room<CityState> joined, string characterId)
        {
            room = joined; selfId = characterId;
            if (GameObject.Find("Ground") == null)
            {
                var ground = GameObject.CreatePrimitive(PrimitiveType.Plane); groundObject = ground;
                ground.name = "Ground"; ground.transform.localScale = new Vector3(20, 1, 20); ground.transform.position = new Vector3(0, -.03f, 0);
                ground.GetComponent<Renderer>().material.color = new Color(0.45f, 0.55f, 0.4f);
            }
        }

        GameObject groundObject;
        void OnDestroy()
        {
            if (groundObject != null) Destroy(groundObject);
            foreach (var go in bodies.Values) if (go != null) Destroy(go);
            foreach (var go in carBodies.Values) if (go != null) Destroy(go);
        }

        void DrawVehicles()
        {
            var cars = room?.State?.vehicles;
            if (cars == null) return;
            foreach (var key in new List<string>(carBodies.Keys)) if (!cars.ContainsKey(key)) { Destroy(carBodies[key]); carBodies.Remove(key); }
            var zone = room.State.players[selfId]?.zone;
            foreach (var key in cars.Keys)
            {
                var c = cars[key];
                if (c == null) continue;
                if (!carBodies.TryGetValue(key, out var go))
                {
                    go = new GameObject("Vehicle " + c.model);
                    var spec = GameConfig.Vehicle(c.model);
                    if (WorldArt.Create("vh_" + spec.id, go.transform) != null) go.AddComponent<WheelSpin>();
                    else
                    {
                        var placeholder = GameObject.CreatePrimitive(PrimitiveType.Cube);
                        Destroy(placeholder.GetComponent<Collider>());
                        placeholder.transform.SetParent(go.transform, false);
                        placeholder.transform.localPosition = Vector3.up * 0.55f;
                        placeholder.transform.localScale = new Vector3(spec.width, 1.1f, spec.length);
                        placeholder.GetComponent<Renderer>().material.color = new Color32(
                            (byte)(spec.color >> 16), (byte)(spec.color >> 8), (byte)spec.color, 255);
                    }
                    go.transform.position = Coordinates.ToUnity(c.x, c.z);
                    carBodies[key] = go;
                }
                go.SetActive(zone == null || c.zone == zone);
                var target = Coordinates.ToUnity(c.x, c.z);
                go.transform.position = Vector3.Lerp(go.transform.position, target, 1f - Mathf.Exp(-smoothing * Time.deltaTime));
                go.transform.rotation = Quaternion.Euler(0, Coordinates.VehicleYawToUnity(c.h), 0);
                DrawDriver(key, c, go.transform);
            }
        }

        // Where a driver sits (metres, in the model's own space). Only vehicles one can look into; the others have dark glass.
        static readonly Dictionary<string, Vector3> seats = new() {
            ["bicycle"] = new Vector3(0, .36f, -.12f), ["scooter"] = new Vector3(0, .22f, 0), ["cabrio"] = new Vector3(-.35f, .12f, -.2f) };
        public static Vector3 Seat(string model) => seats[model];
        readonly Dictionary<string, (string driver, Person person)> drivers = new();
        public Person DriverOf(string vehicle) => drivers.TryGetValue(vehicle, out var d) ? d.person : null;

        void DrawDriver(string key, Vehicle car, Transform body)
        {
            drivers.TryGetValue(key, out var shown);
            var driver = car.driver ?? "";
            if (shown.person != null && shown.driver != driver) { Destroy(shown.person.gameObject); shown = default; drivers.Remove(key); }
            if (driver == "" || shown.person != null || !seats.TryGetValue(car.model, out var seat) || !room.State.players.TryGetValue(driver, out var who) || who == null) return;
            var person = Person.Create(body, who.appearance, who.outfit);
            person.transform.localPosition = seat; person.riding = true;
            drivers[key] = (driver, person);
        }

        Camera eye;
        void LateUpdate()
        {
            if (eye == null) eye = Camera.main;
            if (eye == null) return;
            foreach (var body in bodies.Values) if (body != null && body.transform.Find("Name") is { } label) label.rotation = eye.transform.rotation;   // readable from every side
        }

        void Update()
        {
            DrawVehicles();
            var players = room?.State?.players;
            if (players == null) return;
            foreach (var key in new List<string>(bodies.Keys))
                if (!players.ContainsKey(key)) { Destroy(bodies[key]); bodies.Remove(key); targets.Remove(key); bodyZone.Remove(key); }
            foreach (var key in players.Keys)
            {
                var p = players[key];
                if (p == null) continue;
                var target = Coordinates.ToUnity(p.x, p.z, 1f);
                if (key == selfId && walker != null && walker.PredictedPosition is Vector3 own) target = own;
                if (!bodies.TryGetValue(key, out var body))
                {
                    body = new GameObject("Player " + p.name);
                    body.transform.position = target;
                    var label = new GameObject("Name").AddComponent<TextMesh>();
                    label.text = p.name; label.fontSize = 48; label.characterSize = 0.045f; label.anchor = TextAnchor.LowerCenter;
                    label.color = WorldArt.Hex(key == selfId ? "ffe9a8" : "f9f8ef");
                    label.transform.SetParent(body.transform, false); label.transform.localPosition = new Vector3(0, .85f, 0);
                    bodies[key] = body;
                }
                targets[key] = target;
                if (!bodyZone.TryGetValue(key, out var zoneBefore) || zoneBefore != p.zone) { bodyZone[key] = p.zone; body.transform.position = target; }
                body.SetActive(string.IsNullOrEmpty(p.vehicle));   // a person in a vehicle is drawn as the vehicle
                var before = body.transform.position;
                body.transform.position = Vector3.Lerp(before, target, 1f - Mathf.Exp(-smoothing * Time.deltaTime));
                var person = body.GetComponentInChildren<Person>(true);
                // New clothes (a shift starts or ends) are a new body.
                if (person == null || !person.Wears(p.appearance, p.outfit))
                {
                    if (person != null) Destroy(person.gameObject);
                    person = Person.Create(body.transform, p.appearance, p.outfit);
                }
                var (sx, sz) = Coordinates.ToServer(body.transform.position);
                person.transform.localPosition = Vector3.up * ((world != null ? world.HeightAt(sx, sz) : 0) - 1f);   // the body's own point is at 1 m
                person.Move(body.transform.position - before, Time.deltaTime);
                person.activity = p.activity; person.gesture = p.gesture;
            }
        }
    }
}
