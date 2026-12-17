using System;
using System.Collections.Generic;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class WorldArtSize { public string id; public float w, h, d; }
    [Serializable] public class WorldArtBounds { public WorldArtSize[] entries; }

    /// <summary>
    /// The approved model set (docs/design): finds a model by its catalogue id and gives it URP materials. Colours are part
    /// of the material names written by tools/design-review/unity-*.py, so one material per colour is shared by everything.
    /// </summary>
    public static class WorldArt
    {
        static readonly Dictionary<string, WorldArtSize> sizes = new();
        static readonly Dictionary<string, GameObject> prefabs = new();
        static readonly Dictionary<string, Material> materials = new();
        static Shader shader;
        static Shader Lit => shader != null ? shader : shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");

        public static Color Hex(string hex) => ColorUtility.TryParseHtmlString("#" + hex, out var c) ? c : Color.magenta;
        public static Color Rgb(int rgb) => new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255);

        public static WorldArtSize Size(string id)
        {
            if (sizes.Count == 0)
                foreach (var e in JsonUtility.FromJson<WorldArtBounds>(Resources.Load<TextAsset>("WorldArt/bounds").text).entries) sizes[e.id] = e;
            return id != null && sizes.TryGetValue(id, out var s) ? s : null;
        }

        static Material lampGlass;
        /// <summary>The glass of the street lamps; DayLight makes it glow at night. Kept as an asset so builds include the glowing shader.</summary>
        public static Material LampGlass
        {
            get
            {
                if (lampGlass != null) return lampGlass;
                var asset = Resources.Load<Material>("WorldArt/LampGlow");
                return asset == null ? null : lampGlass = new Material(asset) { name = "sf_lamp_glass" };
            }
        }

        static GameObject Prefab(string id)
        {
            if (string.IsNullOrEmpty(id)) return null;
            if (!prefabs.TryGetValue(id, out var p))
                prefabs[id] = p = Resources.Load<GameObject>((id.StartsWith("vh_") ? "Vehicles/" : "WorldArt/") + id);
            return p;
        }

        /// <summary>A new copy of the model, or null when the set has no such model. `paint` (0xRRGGBB) recolours a vehicle body.</summary>
        public static GameObject Create(string id, Transform parent, int paint = 0)
        {
            var prefab = Prefab(id);
            if (prefab == null) return null;
            // A model of one mesh keeps the axis correction of the FBX file on its root; a holder protects it from being overwritten.
            var holder = new GameObject(id); holder.transform.SetParent(parent, false);
            Paint(UnityEngine.Object.Instantiate(prefab, holder.transform), paint);
            return holder;
        }

        public static void Paint(GameObject model, int paint = 0)
        {
            foreach (var renderer in model.GetComponentsInChildren<Renderer>(true))
            {
                var slots = renderer.sharedMaterials;
                for (int i = 0; i < slots.Length; i++)
                    if (slots[i] != null) slots[i] = Named(slots[i].name, paint) ?? slots[i];
                renderer.sharedMaterials = slots;
            }
        }

        static Material Named(string name, int paint)
        {
            var hex = name.Substring(name.LastIndexOf('_') + 1);
            if (hex.Length != 6 || !ColorUtility.TryParseHtmlString("#" + hex, out var colour)) return null;
            if (paint != 0 && name.StartsWith("vh_paint")) { colour = Rgb(paint); name = "vh_paint_" + paint.ToString("x6"); }
            return Make(name, colour, name.Contains("glass") ? .7f : .16f);
        }

        /// <summary>A shared plain material; the same name always gives the same material.</summary>
        public static Material Make(string name, Color colour, float smoothness = .16f)
        {
            if (name.StartsWith("sf_lamp_glass") && LampGlass != null) return LampGlass;
            if (materials.TryGetValue(name, out var m) && m != null) return m;
            m = new Material(Lit) { name = name, color = colour, enableInstancing = true };
            m.SetFloat("_Smoothness", smoothness);
            return materials[name] = m;
        }
    }
}
