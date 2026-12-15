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

        public IReadOnlyDictionary<string, GameObject> Bodies => bodies;

        public void Attach(Room<CityState> joined, string characterId)
        {
            room = joined; selfId = characterId;
            if (GameObject.Find("Ground") == null)
            {
                var ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
                ground.name = "Ground"; ground.transform.localScale = new Vector3(20, 1, 20);
                ground.GetComponent<Renderer>().material.color = new Color(0.45f, 0.55f, 0.4f);
            }
        }

        void Update()
        {
            var players = room?.State?.players;
            if (players == null) return;
            foreach (var key in new List<string>(bodies.Keys))
                if (!players.ContainsKey(key)) { Destroy(bodies[key]); bodies.Remove(key); targets.Remove(key); }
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
                body.transform.position = Vector3.Lerp(body.transform.position, target, 1f - Mathf.Exp(-smoothing * Time.deltaTime));
            }
        }
    }
}
