using System.Collections.Generic;
using Colyseus;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// Draws the characters the server tells us about. Debug-grade bodies (capsules) on purpose: the real characters
    /// come from the Blender asset factory. The view never decides anything; it only follows server positions.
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
        readonly Dictionary<string, GameObject> vehicleModels = new();
        readonly Dictionary<string, Material> vehiclePalette = new();
        public IReadOnlyDictionary<string, GameObject> CarBodies => carBodies;

        public IReadOnlyDictionary<string, GameObject> Bodies => bodies;

        public void Attach(Room<CityState> joined, string characterId)
        {
            room = joined; selfId = characterId;
            if (GameObject.Find("Ground") == null)
            {
                var ground = GameObject.CreatePrimitive(PrimitiveType.Plane); groundObject = ground;
                ground.name = "Ground"; ground.transform.localScale = new Vector3(20, 1, 20);
                ground.GetComponent<Renderer>().material.color = new Color(0.45f, 0.55f, 0.4f);
            }
        }

        GameObject groundObject;
        void OnDestroy()
        {
            if (groundObject != null) Destroy(groundObject);
            foreach (var go in bodies.Values) if (go != null) Destroy(go);
            foreach (var go in carBodies.Values) if (go != null) Destroy(go);
            foreach (var material in vehiclePalette.Values) Destroy(material);
        }

        void ApplyVehiclePalette(GameObject model)
        {
            foreach (var renderer in model.GetComponentsInChildren<MeshRenderer>())
            {
                var slots = renderer.sharedMaterials;
                for (int i = 0; i < slots.Length; i++)
                {
                    var name = slots[i].name;
                    if (!vehiclePalette.TryGetValue(name, out var material))
                    {
                        var hex = name.Substring(name.LastIndexOf('_') + 1);
                        if (!ColorUtility.TryParseHtmlString("#" + hex, out var colour)) continue;
                        var shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
                        material = new Material(shader) { name = name, color = colour };
                        material.SetFloat("_Smoothness", name.Contains("glass") ? .7f : .18f);
                        vehiclePalette.Add(name, material);
                    }
                    slots[i] = material;
                }
                renderer.sharedMaterials = slots;
            }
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
                    if (!vehicleModels.TryGetValue(spec.id, out var prefab))
                    {
                        prefab = Resources.Load<GameObject>("Vehicles/vh_" + spec.id);
                        vehicleModels[spec.id] = prefab;
                    }
                    if (prefab != null)
                    {
                        ApplyVehiclePalette(Instantiate(prefab, go.transform));
                    }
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
            }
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
                    body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                    body.name = "Player " + p.name;
                    body.GetComponent<Renderer>().material.color = key == selfId ? new Color(0.2f, 0.5f, 0.9f) : new Color(0.9f, 0.6f, 0.2f);
                    body.transform.position = target;
                    var label = new GameObject("Name").AddComponent<TextMesh>();
                    label.text = p.name; label.characterSize = 0.15f; label.anchor = TextAnchor.LowerCenter;
                    label.transform.SetParent(body.transform, false); label.transform.localPosition = new Vector3(0, 1.3f, 0);
                    bodies[key] = body;
                }
                targets[key] = target;
                if (!bodyZone.TryGetValue(key, out var zoneBefore) || zoneBefore != p.zone) { bodyZone[key] = p.zone; body.transform.position = target; }
                body.SetActive(string.IsNullOrEmpty(p.vehicle));   // a person in a vehicle is drawn as the vehicle
                body.transform.position = Vector3.Lerp(body.transform.position, target, 1f - Mathf.Exp(-smoothing * Time.deltaTime));
            }
        }
    }
}
