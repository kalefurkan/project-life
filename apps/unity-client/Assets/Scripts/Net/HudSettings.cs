using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace ProjectLife.Net
{
    /// <summary>Settings (volume, credits) and the map of the neighbourhood; both only read, nothing here changes game state.</summary>
    public partial class HudView
    {
        const string VolumeKey = "pl.volume";
        public static float Volume { get; private set; } = -1;
        /// <summary>Sound volume in steps of ten percent; kept between visits.</summary>
        public static void SetVolume(float v) { Volume = Mathf.Round(Mathf.Clamp01(v) * 10) / 10; PlayerPrefs.SetFloat(VolumeKey, Volume); AudioListener.volume = Volume; }
        public static void LoadVolume() { if (Volume < 0) Volume = PlayerPrefs.GetFloat(VolumeKey, 1f); AudioListener.volume = Volume; }

        public const string CreditsText =
            "Ses efektleri: Oculus Audio Pack 01, Oculus VR, LLC (Meta Open Sound). Lisans: CC BY 4.0, creativecommons.org/licenses/by/4.0\n" +
            "Piyano notaları: Meta Piano, Meta. Lisans: CC0 1.0\n" +
            "Karakter modelleri ve animasyonlar: Quaternius (Ultimate Modular Men, Ultimate Modular Women, Universal Animation Library). Lisans: CC0 1.0\n" +
            "Yüzey fotoğrafları ve sokak eşyaları: Poly Haven. Lisans: CC0 1.0\n" +
            "Yazı tipi: Plus Jakarta Sans, SIL Open Font License 1.1";

        Texture2D mapTexture; RawImage mapView; RectTransform mapDot; string mapDrawn; Rect mapBounds;
        Text volumeText;

        void DrawSettings()
        {
            if (!Fresh("settings", Volume.ToString("F1"), out var c)) return;
            Forget("volume:"); Heading(c, "Ayarlar");
            Row(c, "Ses · %" + Mathf.RoundToInt(Volume * 100));
            Pair(c, "Kıs", () => SetVolume(Volume - .1f), "volume:down", "Aç", () => SetVolume(Volume + .1f), "volume:up");
            Press(c.content, Volume <= 0 ? "Sesi aç" : "Sessiz", 20, c.y, c.width - 40, Touch, () => SetVolume(Volume <= 0 ? 1f : 0f), "volume:mute", false); c.y += Touch + 16;
            Heading(c, "Emeği geçenler"); Says(c, CreditsText, 250);
            Done("settings", c);
        }

        void DrawMap()
        {
            var hood = world?.Hood; if (hood == null || hood.chunks == null) return;
            var c = cards["map"];
            if (c.drawn != hood.id)
            {
                c.drawn = hood.id; foreach (Transform t in c.content) Destroy(t.gameObject);
                c.y = 20; Heading(c, hood.name ?? "Harita");
                float side = c.width - 40; int n = 256;
                if (mapTexture != null) Destroy(mapTexture);
                mapTexture = new Texture2D(n, n, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear };
                var px = new Color32[n * n]; var ground = new Color32(0xe0, 0xe6, 0xcf, 255); for (int i = 0; i < px.Length; i++) px[i] = ground;
                float x0 = float.MaxValue, x1 = float.MinValue, z0 = float.MaxValue, z1 = float.MinValue;
                foreach (var ch in hood.chunks) if (ch.items != null) foreach (var it in ch.items) { x0 = Mathf.Min(x0, it.x - it.w / 2); x1 = Mathf.Max(x1, it.x + it.w / 2); z0 = Mathf.Min(z0, it.z - it.d / 2); z1 = Mathf.Max(z1, it.z + it.d / 2); }
                if (x0 > x1) { x0 = z0 = -50; x1 = z1 = 50; }
                float span = Mathf.Max(x1 - x0, z1 - z0, 1) * 1.04f; float cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
                mapBounds = new Rect(cx - span / 2, cz - span / 2, span, span);
                foreach (var ch in hood.chunks) if (ch.items != null) foreach (var it in ch.items)
                {
                    var color = it.kind == "road" ? new Color32(0xb9, 0xbd, 0xb0, 255) : new Color32(0x4f, 0x7f, 0x72, 255);
                    int ax = Mathf.Clamp((int)((it.x - it.w / 2 - mapBounds.x) / span * n), 0, n - 1), bx = Mathf.Clamp((int)((it.x + it.w / 2 - mapBounds.x) / span * n), 0, n - 1);
                    int ay = Mathf.Clamp((int)((it.z - it.d / 2 - mapBounds.y) / span * n), 0, n - 1), by = Mathf.Clamp((int)((it.z + it.d / 2 - mapBounds.y) / span * n), 0, n - 1);
                    for (int y = ay; y <= by; y++) for (int x = ax; x <= bx; x++) if (it.kind == "road" ? px[y * n + x].Equals(ground) : true) px[y * n + x] = color;
                }
                mapTexture.SetPixels32(px); mapTexture.Apply();
                var frame = Box("Map", c.content, 20, c.y, side, side, Border, 8);
                mapView = Empty("image", frame, 1, 1, side - 2, side - 2).gameObject.AddComponent<RawImage>(); mapView.texture = mapTexture; mapView.raycastTarget = false;
                var dot = Box("You", frame, 0, 0, 14, 14, Bad, 7); mapDot = dot; c.y += side + 12;
                Says(c, "Kırmızı nokta sensin. Koyu alanlar binalar, açık şeritler yollar.", 40); Done("map", c);
            }
            var state = walker?.room?.State;
            if (mapDot != null && state?.players != null && walker != null && state.players.TryGetValue(walker.selfId, out var me) && me != null)
            {
                float side = cards["map"].width - 42;
                float fx = (float)((me.x - mapBounds.x) / mapBounds.width), fy = (float)((me.z - mapBounds.y) / mapBounds.height);
                mapDot.anchoredPosition = new Vector2(fx * side - 6, -(1 - fy) * side - 6 + 0);
            }
        }
    }
}
