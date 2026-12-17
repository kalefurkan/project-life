using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace ProjectLife.Net
{
    /// <summary>
    /// The approved light of day, sunset and night (docs/design/atmosphere; numbers from tools/design-review/render.mjs), blended by the
    /// game clock. The clock runs like the web client's: 09:00 at the start of a visit, one game day in `minutesPerDay` real minutes.
    /// Only a picture: no rule depends on it.
    /// </summary>
    public class DayLight : MonoBehaviour
    {
        struct Look { public Color back, sky, sun; public float ambient, power; public Vector3 from; }
        // three.js spreads light by pi where Unity does not, hence the smaller numbers; directions are mirrored in x like every coordinate.
        static readonly Look day = new() { back = WorldArt.Hex("c9dae1"), sky = WorldArt.Hex("e1f2ff"), ambient = 1.8f, sun = WorldArt.Hex("ffefd1"), power = 2.1f, from = new Vector3(-5, 9, 6) },
            dusk = new() { back = WorldArt.Hex("cfaba1"), sky = WorldArt.Hex("e1acb4"), ambient = 1.2f, sun = WorldArt.Hex("ffaf6c"), power = 2f, from = new Vector3(-8, 2.7f, 4) },
            night = new() { back = WorldArt.Hex("25374e"), sky = WorldArt.Hex("94baff"), ambient = .78f, sun = WorldArt.Hex("a3c6ff"), power = .36f, from = new Vector3(-5, 9, 6) };
        const float LampHeight = 3.18f, LampReach = 7.5f;

        public WorldImporter world; public Camera cam; public Transform focus;
        /// <summary>Hour of the day for tests and pictures; null follows the clock.</summary>
        public float? hourOverride;
        public float Hour => hourOverride ?? Mathf.Repeat(9 + (Time.realtimeSinceStartup - started) / 60f / GameConfig.Data.minutesPerDay * 24, 24);
        /// <summary>0 by day, 1 at night; 0 inside, where the lamps of the room are always on.</summary>
        public float Night { get; private set; }
        public int LampsLit { get; private set; }
        public Light Sun => sun;

        Light sun; Light[] lamps; Material glass; float started, next; AmbientMode oldMode; Color oldAmbient;
        readonly List<Vector3> posts = new();

        void Awake()
        {
            started = Time.realtimeSinceStartup; oldMode = RenderSettings.ambientMode; oldAmbient = RenderSettings.ambientLight;
            sun = new GameObject("Sun").AddComponent<Light>(); sun.type = LightType.Directional; sun.shadows = LightShadows.Soft; sun.shadowStrength = .8f;
            lamps = new Light[Application.isMobilePlatform ? 4 : 8];
            for (int i = 0; i < lamps.Length; i++)
            {
                var l = lamps[i] = new GameObject("Lamp light").AddComponent<Light>(); l.transform.SetParent(sun.transform, false);
                l.type = LightType.Point; l.color = WorldArt.Hex("ffc06c"); l.range = LampReach; l.shadows = LightShadows.None; l.enabled = false;
            }
            glass = WorldArt.LampGlass;
        }
        void OnDestroy()
        {
            if (sun != null) Destroy(sun.gameObject);
            RenderSettings.ambientMode = oldMode; RenderSettings.ambientLight = oldAmbient;
            if (glass != null) glass.SetColor("_EmissionColor", Color.black);
        }

        static Look Mix(Look a, Look b, float t) => new()
        {
            back = Color.Lerp(a.back, b.back, t), sky = Color.Lerp(a.sky, b.sky, t), sun = Color.Lerp(a.sun, b.sun, t),
            ambient = Mathf.Lerp(a.ambient, b.ambient, t), power = Mathf.Lerp(a.power, b.power, t), from = Vector3.Lerp(a.from, b.from, t)
        };
        static float Step(float v, float from, float to) => Mathf.SmoothStep(0, 1, Mathf.InverseLerp(from, to, v));

        void LateUpdate()
        {
            float hour = Hour; bool inside = world != null && world.IsRoom && !world.IsOutdoor;
            float light = Step(hour, 5.4f, 7.4f) * (1 - Step(hour, 18.6f, 20.4f)), low = 1 - Step(Mathf.Min(hour - 5, 21 - hour), 1, 4.5f);
            var evening = dusk; if (hour < 12) evening.from.x = -evening.from.x;      // the morning sun stands on the other side
            var look = inside ? day : Mix(Mix(day, evening, low), night, 1 - light);
            Night = inside ? 0 : 1 - light;
            sun.transform.rotation = Quaternion.LookRotation(-look.from); sun.color = look.sun; sun.intensity = look.power / Mathf.PI * 1.75f;
            RenderSettings.ambientMode = AmbientMode.Flat; RenderSettings.ambientLight = look.sky * (look.ambient / Mathf.PI * 1.1f);
            if (cam != null) { cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = look.back; }
            float glow = Mathf.InverseLerp(.25f, .8f, Night);
            if (glass != null) glass.SetColor("_EmissionColor", WorldArt.Hex("ffba55").linear * (1.4f * glow));
            foreach (var l in lamps) l.intensity = 5 * glow;
            if (Time.unscaledTime >= next) { next = Time.unscaledTime + .3f; Place(glow > 0); }
        }

        /// <summary>The few real lights stand at the street lamps nearest to the player.</summary>
        void Place(bool on)
        {
            posts.Clear(); var at = focus != null ? focus.position : cam != null ? cam.transform.position : Vector3.zero;
            if (on && world != null && !world.IsRoom)
                foreach (var chunk in world.LiveChunks.Values)
                    foreach (Transform t in chunk.transform)
                        if (t.name == "sf_lamp") posts.Add(t.position);
            posts.Sort((a, b) => (a - at).sqrMagnitude.CompareTo((b - at).sqrMagnitude));
            LampsLit = Mathf.Min(posts.Count, lamps.Length);
            for (int i = 0; i < lamps.Length; i++) { lamps[i].enabled = i < LampsLit; if (i < LampsLit) lamps[i].transform.position = posts[i] + Vector3.up * LampHeight; }
        }
    }
}
