using System.Collections.Generic;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// One dressed body of the approved set (Resources/Characters) with the shared clips. What it wears and does comes from the
    /// server state: `appearance` (JSON of the chosen look), `outfit` (a jacket id or "uniform:&lt;key&gt;"), `activity` and `gesture`.
    /// </summary>
    public class Person : MonoBehaviour
    {
        [System.Serializable] class Appearance { public string faceModel, skin, hairColor, face, eyes, hair, beard, glasses, hat, bag, accessory, height, build; }
        static readonly Dictionary<string, AnimationClip[]> clips = new();
        public static readonly string[] Looks = { "qt_student_f", "qt_neighbor_m", "qt_clerk_f", "qt_manager_m", "qt_grower_m", "qt_builder_f", "qt_mechanic_m", "qt_runner_f" };

        public string activity, gesture; public bool riding;
        /// <summary>The clip on screen now ("walk", "sit"…).</summary>
        public string Playing { get; private set; }
        public string Model { get; private set; }
        string wornAppearance, wornOutfit; float speed; Quaternion facing = Quaternion.identity; Transform body;
        Animation player; GameObject prop; string propShown; float restAngle;

        public bool Wears(string appearance, string outfit) => wornAppearance == appearance && wornOutfit == outfit;

        public static Person Create(Transform parent, string appearance, string outfit)
        {
            Appearance a = null;
            try { a = string.IsNullOrEmpty(appearance) ? null : JsonUtility.FromJson<Appearance>(appearance); } catch (System.ArgumentException) { }   // an unreadable look is an ordinary look
            bool man = a?.faceModel == "Erkek";
            var data = GameConfig.Data;
            var tint = new Dictionary<string, int> { ["Skin"] = GameConfig.Colour(data.skins, a?.skin, 0xdca883), ["Hair"] = GameConfig.Colour(data.hairs, a?.hairColor, 0x3f2a1e) };
            bool uniform = outfit != null && outfit.StartsWith("uniform:");
            // A close crop: the hair of the body takes the colour of stubble; the eyebrows keep the hair colour.
            if (Wardrobe.Eye(a?.eyes) is int eye) tint[man ? "Eye" : "Brown"] = eye;
            if (Wardrobe.Shaved(a?.hair)) { tint["Eyebrows"] = tint["Hair"]; tint["Hair"] = Pack(Color.Lerp(WorldArt.Rgb(tint["Skin"]), WorldArt.Rgb(tint["Hair"]), .9f)); }
            string model = uniform ? "job_" + outfit.Substring(8) + (man ? "_m" : "_f") : man ? "qt_neighbor_m" : "qt_student_f";
            if (!uniform)
            {
                int top = GameConfig.Colour(data.clothing, outfit, data.clothing[0].color), bottom = GameConfig.Colour(data.clothing, "denim", 0), shoes = GameConfig.Colour(data.clothing, "sneakers", 0);
                tint[man ? "LightBrown" : "White"] = top; tint[man ? "LightBlue" : "Orange"] = bottom; tint[man ? "Red_Dark" : "Grey"] = shoes;
            }
            var person = Build(parent, model, tint) ?? Build(parent, man ? "qt_neighbor_m" : "qt_student_f", tint);
            person.wornAppearance = appearance; person.wornOutfit = outfit;
            if (a != null) person.Style(a, man, uniform, WorldArt.Rgb(tint["Hair"]), WorldArt.Rgb(tint["Skin"]));
            return person;
        }

        static int Pack(Color c) => (Mathf.RoundToInt(c.r * 255) << 16) | (Mathf.RoundToInt(c.g * 255) << 8) | Mathf.RoundToInt(c.b * 255);

        /// <summary>Pieces worn on top of the body (hair style, beard, hat…), for tests.</summary>
        public List<GameObject> Worn { get; private set; } = new();

        Transform head; Vector3 faceScale = Vector3.one;
        /// <summary>Head bone scale now (for tests).</summary>
        public Vector3 HeadScale => head != null ? head.localScale : Vector3.one;
        /// <summary>Animation writes every bone each frame, so the face shape is put back after it.</summary>
        void LateUpdate() { if (head != null && faceScale != Vector3.one) head.localScale = faceScale; }

        void Style(Appearance a, bool man, bool uniform, Color hair, Color skin)
        {
            body.localScale = Wardrobe.Size(a.height, a.build);
            faceScale = Wardrobe.FaceScale(a.face);
            foreach (var t in body.GetComponentsInChildren<Transform>(true)) if (t.name == "Head") head = t;
            Worn = Wardrobe.Wear(body.gameObject, man, Wardrobe.Pieces(a.hair, a.beard, a.glasses, a.hat, a.bag, a.accessory, man, uniform), hair, skin);
        }

        /// <summary>One of the catalogue looks in its own colours (people of the street).</summary>
        public static Person Create(Transform parent, string model) => Build(parent, model, null);

        static Person Build(Transform parent, string model, Dictionary<string, int> tint)
        {
            var prefab = Resources.Load<GameObject>("Characters/" + model);
            if (prefab == null) return null;
            var holder = new GameObject("Person " + model); holder.transform.SetParent(parent, false);
            var person = holder.AddComponent<Person>(); person.Model = model;
            var body = Instantiate(prefab, holder.transform); body.name = model; person.body = body.transform;
            Dress(body, tint);
            var sex = model.EndsWith("_m") ? "m" : "f";
            if (!clips.TryGetValue(sex, out var list)) clips[sex] = list = Resources.LoadAll<AnimationClip>("Characters/clips_" + sex);
            person.player = body.GetComponent<Animation>(); if (person.player == null) person.player = body.AddComponent<Animation>();
            person.player.playAutomatically = false; person.player.cullingType = AnimationCullingType.BasedOnRenderers;
            foreach (var clip in list) person.player.AddClip(clip, clip.name.Substring(clip.name.LastIndexOf('|') + 1));
            person.Show("Idle_Neutral", 1);
            return person;
        }

        static void Dress(GameObject body, Dictionary<string, int> tint)
        {
            foreach (var r in body.GetComponentsInChildren<SkinnedMeshRenderer>(true))
            {
                r.updateWhenOffscreen = false;
                var slots = r.sharedMaterials;
                for (int i = 0; i < slots.Length; i++)
                {
                    if (slots[i] == null) continue;
                    int cut = slots[i].name.LastIndexOf('_'); if (cut < 0) continue;
                    string name = slots[i].name.Substring(0, cut), hex = slots[i].name.Substring(cut + 1);
                    if (hex.Length != 6) continue;
                    var colour = WorldArt.Hex(hex);
                    if (tint != null)
                    {
                        if (tint.TryGetValue(name, out var own)) colour = WorldArt.Rgb(own);
                        else if (name == "Skin_Darker") colour = WorldArt.Rgb(tint["Skin"]) * .86f;
                        else if (name.StartsWith("Hair") || name == "Eyebrows" || name == "Beard") colour = WorldArt.Rgb(tint["Hair"]);
                        colour.a = 1;
                    }
                    slots[i] = WorldArt.Make("person_" + ColorUtility.ToHtmlStringRGB(colour), colour, .1f);
                }
                r.sharedMaterials = slots;
            }
        }

        /// <summary>Tells how far the person went this frame: gives the walking clip its pace and turns the body that way.</summary>
        public void Move(Vector3 moved, float dt)
        {
            if (dt <= 0) return;
            moved.y = 0;
            float now = moved.magnitude / dt;
            if (now > 25) now = 0;       // a change of place
            speed = Mathf.Lerp(speed, now, 1 - Mathf.Exp(-14 * dt));
            if (now > .4f) facing = Quaternion.LookRotation(moved);
            transform.rotation = Quaternion.Slerp(transform.rotation, facing, 1 - Mathf.Exp(-12 * dt));
        }
        public void Face(Quaternion to) { facing = to; transform.rotation = to; }

        bool Has(string clip) => player.GetClip(clip) != null;
        void Show(string clip, float pace)
        {
            if (!Has(clip)) clip = "Idle_Neutral";
            if (Playing != clip) { if (Playing == null) player.Play(clip); else player.CrossFade(clip, .18f); Playing = clip; }
            player[clip].speed = pace;
        }

        void Update()
        {
            if (player == null) return;
            var parts = (gesture ?? "").Split(':'); string pose = !string.IsNullOrEmpty(activity) ? activity : parts[0];
            bool lying = pose == "sleep" && !riding;
            restAngle = Mathf.Lerp(restAngle, lying ? -90 : 0, 1 - Mathf.Exp(-6 * Time.deltaTime));
            body.localRotation = Quaternion.Euler(restAngle, 0, 0); body.localPosition = lying ? new Vector3(0, .6f, -.9f) : Vector3.zero;
            if (riding) Show("U_Driving_Loop", 1);
            else if (speed > 6.2f) Show("U_Jog_Fwd_Loop", Mathf.Clamp(speed / 5, 1, 1.7f));
            else if (speed > .25f) Show("U_Walk_Loop", Mathf.Clamp(.6f + speed * .2f, .8f, 1.6f));
            else Show(pose switch
            {
                "eat" => "PL_eat", "drink" => "PL_drink",
                "sit" or "rest" or "lesson" or "read" => "U_Sitting_Idle_Loop", "type" => "U_Sitting_Talking_Loop",
                "hammer" => "U_Fixing_Kneeling", "stock" or "pick" => "U_PickUp_Table", "cut" or "sweep" or "stir" or "hand" => "Interact",
                "steer" => "U_Driving_Loop", "wave" => "Wave", "talk" or "social" => "U_Idle_Talking_Loop", _ => "Idle_Neutral",
            }, 1);
            Hold(Playing == "PL_eat" ? "prop_eat" : Playing == "PL_drink" ? "prop_drink" : null);
        }

        /// <summary>The apple and the tea glass are skinned to the wrist alone: give their mesh this body's bones and they follow the hand.</summary>
        void Hold(string wanted)
        {
            if (propShown == wanted) return;
            propShown = wanted;
            if (prop != null) Destroy(prop);
            var prefab = wanted == null ? null : Resources.Load<GameObject>("Characters/" + wanted);
            if (prefab == null) return;
            prop = Instantiate(prefab, body); Dress(prop, null);
            var bones = new Dictionary<string, Transform>();
            foreach (var t in body.GetComponentsInChildren<Transform>()) if (!t.IsChildOf(prop.transform)) bones[t.name] = t;
            foreach (var r in prop.GetComponentsInChildren<SkinnedMeshRenderer>())
            {
                var list = r.bones;
                for (int i = 0; i < list.Length; i++) if (list[i] != null && bones.TryGetValue(list[i].name, out var mine)) list[i] = mine;
                r.bones = list; r.rootBone = bones.TryGetValue("Wrist.R", out var wrist) ? wrist : r.rootBone; r.updateWhenOffscreen = true;
            }
        }
        public bool Holding => prop != null;
    }

    /// <summary>People of the streets: they walk the loops of errands worked out by the exporter. Scenery only, the server does not know them.</summary>
    public class StreetPeople : MonoBehaviour
    {
        class Walking { public Walker plan; public Person person; public int stop, point; public float until; public Vector2 at; }
        public WorldImporter world;
        readonly List<Walking> people = new(); WorldHood shown; Transform root;
        public int Count => people.Count;
        public Person At(int i) => people[i].person;

        void OnDestroy() { if (root != null) Destroy(root.gameObject); }

        void Load(WorldHood hood)
        {
            if (root != null) Destroy(root.gameObject);
            shown = hood; people.Clear(); root = null;
            if (hood?.people == null) return;
            root = new GameObject("Street people").transform;
            foreach (var plan in hood.people)
            {
                var person = Person.Create(root, Person.Looks[plan.look % Person.Looks.Length]);
                if (person != null) people.Add(new Walking { plan = plan, person = person, at = new Vector2(plan.x, plan.z) });
            }
        }

        void Update()
        {
            var hood = world != null && !world.IsRoom ? world.Hood : null;
            if (!ReferenceEquals(hood, shown)) Load(hood);
            foreach (var w in people)
            {
                var stop = w.plan.stops[w.stop]; var before = w.person.transform.position;
                if (w.until > 0)
                {
                    if (Time.time < w.until) { w.person.Move(Vector3.zero, Time.deltaTime); continue; }
                    w.until = 0; w.point = 0; w.stop = (w.stop + 1) % w.plan.stops.Length; w.person.gesture = null; w.person.gameObject.SetActive(true);
                    continue;
                }
                var next = new Vector2(stop.path[w.point * 2], stop.path[w.point * 2 + 1]);
                w.at = Vector2.MoveTowards(w.at, next, w.plan.speed * Time.deltaTime);
                w.person.transform.position = Coordinates.ToUnity(w.at.x, w.at.y, world.HeightAt(w.at.x, w.at.y));
                w.person.Move(w.person.transform.position - before, Time.deltaTime);
                if (w.at != next || ++w.point * 2 < stop.path.Length) continue;
                w.until = Time.time + stop.seconds;
                if (stop.kind == "door") w.person.gameObject.SetActive(false);
                else w.person.gesture = stop.pose == "none" ? null : stop.pose;
            }
        }
    }
}
