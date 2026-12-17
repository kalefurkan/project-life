using System.Collections.Generic;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// The approved sound places (docs/design/atmosphere/sound.md) with the recordings the web client already uses: talk from the café,
    /// stronger near its door; the own steps on concrete or wood; the saw while somebody works at a bench in the workshop.
    /// </summary>
    public class CitySound : MonoBehaviour
    {
        const float Cafe = .35f, Steps = .4f, Saw = .4f, CafeReach = 14;     // levels of apps/game-client/src/sound.ts
        public WorldImporter world; public IReadOnlyDictionary<string, GameObject> bodies; public WalkController walker; public string selfId;
        public float CafeLevel => cafe.volume; public float SawLevel => saw.volume;
        public int StepsHeard { get; private set; } public string LastStep { get; private set; }

        AudioSource cafe, saw, step; AudioClip[] concrete, wood; GameObject ears; Vector3? last; string place; float walked; int take;

        void Awake()
        {
            ears = new GameObject("Ears");
            foreach (var old in FindObjectsByType<AudioListener>(FindObjectsSortMode.None)) old.enabled = false;
            ears.AddComponent<AudioListener>();                      // at the character, not up at the camera
            cafe = Source("Café", "CRWDConv_Restaurant_LOOP_01", true); saw = Source("Saw", "TOOLHand_WoodCutSaw_OS_01", true); step = Source("Steps", null, false);
            step.spatialBlend = 0; concrete = Takes("Concrete"); wood = Takes("Wood");
        }
        void OnDestroy() { if (ears != null) Destroy(ears); foreach (var s in new[] { cafe, saw, step }) if (s != null) Destroy(s.gameObject); }

        static AudioClip[] Takes(string ground)
        {
            var list = new AudioClip[5];
            for (int i = 0; i < 5; i++) list[i] = Resources.Load<AudioClip>("Sounds/FEETHmn_Shoe" + ground + "Walk_OS_0" + (i + 1));
            return list;
        }
        static AudioSource Source(string name, string clip, bool loop)
        {
            var s = new GameObject("Sound " + name).AddComponent<AudioSource>(); s.playOnAwake = false; s.loop = loop; s.volume = 0; s.dopplerLevel = 0;
            s.spatialBlend = 1; s.rolloffMode = AudioRolloffMode.Custom; s.SetCustomCurve(AudioSourceCurveType.CustomRolloff, AnimationCurve.Constant(0, 1, 1));   // the side it comes from; how loud is set below
            if (clip != null) s.clip = Resources.Load<AudioClip>("Sounds/" + clip);
            return s;
        }

        void Update()
        {
            if (world == null || bodies == null || !bodies.TryGetValue(selfId, out var me) || me == null) return;
            var at = me.transform.position; ears.transform.position = at; var eye = Camera.main; if (eye != null) ears.transform.rotation = Quaternion.Euler(0, eye.transform.eulerAngles.y, 0);

            float wanted = 0;
            if (world.IsRoom) { if (world.HoodId == "w_cafe") { wanted = Cafe; cafe.transform.position = Vector3.up; } }
            else if (world.CafeDoor(at) is Vector3 door) { cafe.transform.position = door; float near = Mathf.Clamp01(1 - Vector3.Distance(door, at) / CafeReach); wanted = Cafe * .8f * near * near; }
            Glide(cafe, wanted);

            wanted = 0;
            if (world.HoodId == "w_workshop")
                foreach (var body in bodies.Values)
                {
                    var person = body != null ? body.GetComponentInChildren<Person>() : null;
                    if (person == null || person.Playing != "U_Fixing_Kneeling") continue;
                    float near = Saw * Mathf.Clamp01(1 - Vector3.Distance(body.transform.position, at) / 20);
                    if (near > wanted) { wanted = near; saw.transform.position = body.transform.position; }
                }
            Glide(saw, wanted);
            Walk(at, me);
        }

        static void Glide(AudioSource s, float wanted)
        {
            s.volume = Mathf.Abs(s.volume - wanted) < .002f ? wanted : Mathf.Lerp(s.volume, wanted, 1 - Mathf.Exp(-Time.deltaTime * 4));
            if (s.volume > 0 && !s.isPlaying) s.Play(); else if (s.volume <= 0 && s.isPlaying) s.Stop();
        }

        void Walk(Vector3 at, GameObject me)
        {
            var before = last; last = at;
            if (place != world.HoodId || before == null) { place = world.HoodId; walked = 0; return; }        // the door: another ground from the next step on
            var moved = at - before.Value; moved.y = 0; float far = moved.magnitude;
            if (far > 2 || walker != null && walker.Driving) { walked = 0; return; }
            walked += far; float pace = far / Mathf.Max(Time.deltaTime, .001f);
            if (walked < (pace > 6.2f ? 2.8f : 2.3f)) return;
            walked = 0; bool boards = world.IsRoom && !world.IsOutdoor; var clips = boards ? wood : concrete; take = (take + 1 + Random.Range(0, 3)) % clips.Length;
            step.volume = 1; step.pitch = Random.Range(.9f, 1.1f); step.PlayOneShot(clips[take], Steps); StepsHeard++; LastStep = boards ? "wood" : "concrete";
        }
    }
}
