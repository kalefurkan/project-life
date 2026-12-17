using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace ProjectLife.Net
{
    /// <summary>Follows the own character. A building or tree between the camera and the character is not drawn (its shadow stays), so the player never loses sight of themselves.</summary>
    public class FollowCamera : MonoBehaviour
    {
        public Transform target;
        public Vector3 offset = new Vector3(0, 7, -7);
        /// <summary>Set by the bootstrap: the things that can stand in the way.</summary>
        public WorldImporter world;
        readonly HashSet<Transform> hidden = new(); readonly HashSet<Transform> now = new();
        readonly Dictionary<Transform, (Bounds box, Renderer[] parts)> known = new();
        float next;
        public int Hidden => hidden.Count;

        void LateUpdate()
        {
            if (target == null) return;
            if ((transform.position - target.position - offset).sqrMagnitude > 900) transform.position = target.position + offset;   // another place: no flight across the map
            transform.position = Vector3.Lerp(transform.position, target.position + offset, 1f - Mathf.Exp(-6f * Time.deltaTime));
            transform.LookAt(target.position + Vector3.up * 0.5f);
            if (world != null && Time.unscaledTime >= next) { next = Time.unscaledTime + .1f; Uncover(); }
        }

        void Uncover()
        {
            now.Clear();
            if (!world.IsRoom)
            {
                var from = transform.position; var to = target.position + Vector3.up * .4f; var way = to - from; float length = way.magnitude; var ray = new Ray(from, way / length);
                foreach (var chunk in world.LiveChunks.Values)
                    foreach (Transform thing in chunk.transform)
                    {
                        if (!known.TryGetValue(thing, out var k)) known[thing] = k = Measure(thing);
                        if (k.box.size.y < 2.2f) continue;
                        if (k.box.Contains(from) || k.box.IntersectRay(ray, out var at) && at < length - .6f) now.Add(thing);
                    }
            }
            foreach (var t in hidden) if (t != null && !now.Contains(t)) Draw(t, true);
            foreach (var t in now) if (!hidden.Contains(t)) Draw(t, false);
            hidden.Clear(); hidden.UnionWith(now);
            if (known.Count > 6000) known.Clear();      // things of places left behind
        }

        static (Bounds, Renderer[]) Measure(Transform thing)
        {
            var parts = thing.GetComponentsInChildren<Renderer>(); var box = new Bounds(thing.position, Vector3.zero); bool first = true;
            foreach (var r in parts) { if (first) box = r.bounds; else box.Encapsulate(r.bounds); first = false; }
            return (box, parts);
        }
        void Draw(Transform thing, bool visible)
        {
            foreach (var r in known.TryGetValue(thing, out var k) ? k.parts : thing.GetComponentsInChildren<Renderer>())
                if (r != null) r.shadowCastingMode = visible ? ShadowCastingMode.On : ShadowCastingMode.ShadowsOnly;
        }
    }
}
