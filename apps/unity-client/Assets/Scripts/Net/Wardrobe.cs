using System.Collections.Generic;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// What the chosen look adds to a body: hair style, beard, glasses, hat, bag and small accessories (Resources/Characters/acc_m|f,
    /// made by tools/design-review/accessories.py), and the height and build. The pieces are made in the body's own space and are
    /// put on the head or chest bone, so they follow every clip. The server only sends the words of the choice; nothing here decides.
    /// </summary>
    public static class Wardrobe
    {
        static readonly Dictionary<string, string> Hair = new() { ["Topuz"] = "hair_bun", ["At kuyruğu"] = "hair_tail", ["Kâkül"] = "hair_fringe", ["Kıvırcık"] = "hair_curls", ["Uzun"] = "hair_long", ["Dalgalı"] = "hair_wavy" };
        static readonly Dictionary<string, string[]> Beard = new() { ["Kirli sakal"] = new[] { "beard_kirli" }, ["Sakal"] = new[] { "beard_sakal", "beard_biyik" }, ["Bıyık"] = new[] { "beard_biyik" } };
        static readonly Dictionary<string, string> Glasses = new() { ["İnce"] = "glasses_ince", ["Güneş"] = "glasses_gunes" };
        static readonly Dictionary<string, string> Hat = new() { ["Bere"] = "hat_bere", ["Kasket"] = "hat_kasket", ["Hasır şapka"] = "hat_hasir", ["Fötr"] = "hat_fotr" };
        static readonly Dictionary<string, string> Bag = new() { ["Sırt çantası"] = "bag_sirt", ["Omuz çantası"] = "bag_omuz" };
        static readonly Dictionary<string, string> Accessory = new() { ["Atkı"] = "acc_atki", ["Kulaklık"] = "acc_kulaklik", ["Kolye"] = "acc_kolye", ["Papyon"] = "acc_papyon" };

        /// <summary>The pieces a look asks for, by name; `man` decides the beard, `uniform` leaves the hat to the job.</summary>
        public static List<string> Pieces(string hair, string beard, string glasses, string hat, string bag, string accessory, bool man, bool uniform)
        {
            var list = new List<string>();
            bool hatted = !uniform && hat != null && Hat.ContainsKey(hat);
            if (hair != null && Hair.TryGetValue(hair, out var h) && !(hatted && h != "hair_long" && h != "hair_wavy")) list.Add(h);
            if (man && beard != null && Beard.TryGetValue(beard, out var b)) list.AddRange(b);
            if (glasses != null && Glasses.TryGetValue(glasses, out var g)) list.Add(g);
            if (hatted) list.Add(Hat[hat]);
            if (bag != null && Bag.TryGetValue(bag, out var bg)) list.Add(bg);
            if (accessory != null && Accessory.TryGetValue(accessory, out var a)) list.Add(a);
            return list;
        }

        public static bool Shaved(string hair) => hair == "Tıraşlı";

        /// <summary>Scale of the body for the chosen height and build (the same numbers as the web client).</summary>
        public static Vector3 Size(string height, string build)
        {
            float wide = build == "İnce" ? .92f : build == "Geniş" ? 1.12f : 1f, tall = height == "Kısa" ? .94f : height == "Uzun" ? 1.06f : 1f;
            return new Vector3(wide, tall, wide);
        }

        /// <summary>Eye colour of the chosen option (null when none is chosen).</summary>
        public static int? Eye(string eyes) => eyes switch { "Kahverengi" => 0x3a2a1c, "Yeşil" => 0x4f8a5a, "Mavi" => 0x4a78b8, "Ela" => 0x9a6a3a, "Gri" => 0x7a8794, _ => null };

        /// <summary>The head is stretched a little for the chosen face: oval stays as modelled, round is wider and lower, square is broad and tall.</summary>
        public static Vector3 FaceScale(string face) => face == "Yuvarlak" ? new Vector3(1.08f, .96f, 1.08f) : face == "Köşeli" ? new Vector3(1.06f, 1.05f, 1.0f) : Vector3.one;

        /// <summary>Puts the pieces on the body (rest pose) in the colours of the look. Returns the pieces now worn.</summary>
        public static List<GameObject> Wear(GameObject body, bool man, IEnumerable<string> pieces, Color hair, Color skin)
        {
            var worn = new List<GameObject>();
            var set = Resources.Load<GameObject>("Characters/acc_" + (man ? "m" : "f"));
            if (set == null) return worn;
            Transform head = null, chest = null;
            foreach (var t in body.GetComponentsInChildren<Transform>(true)) { if (t.name == "Head") head = t; else if (t.name == "Chest") chest = t; }
            if (head == null || chest == null) return worn;
            var want = new HashSet<string>(pieces);
            var instance = Object.Instantiate(set);
            instance.transform.SetPositionAndRotation(body.transform.position, body.transform.rotation);
            foreach (var mesh in instance.GetComponentsInChildren<MeshRenderer>(true))
            {
                if (!want.Contains(mesh.name)) continue;
                var go = mesh.gameObject; bool onHead = mesh.name.StartsWith("hair_") || mesh.name.StartsWith("hat_") || mesh.name.StartsWith("glasses_") || mesh.name.StartsWith("beard_") || mesh.name == "acc_kulaklik";
                go.transform.SetParent(onHead ? head : chest, true); Colour(mesh, hair, skin); worn.Add(go);
            }
            Object.Destroy(instance);
            return worn;
        }

        static void Colour(Renderer r, Color hair, Color skin)
        {
            var slots = r.sharedMaterials;
            for (int i = 0; i < slots.Length; i++)
            {
                var name = slots[i].name; int dot = name.IndexOf('.'); if (dot > 0) name = name.Substring(0, dot);
                int cut = name.LastIndexOf('_'); if (cut < 0 || name.Length - cut - 1 != 6) continue;
                var colour = WorldArt.Hex(name.Substring(cut + 1));
                if (name.StartsWith("Hair_")) colour = hair; else if (name.StartsWith("Stubble_")) colour = Color.Lerp(skin, hair, .42f);
                colour.a = 1; slots[i] = WorldArt.Make("person_" + ColorUtility.ToHtmlStringRGB(colour), colour, .1f);
            }
            r.sharedMaterials = slots;
        }
    }
}
