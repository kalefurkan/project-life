using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace ProjectLife.Net
{
    /// <summary>A thumb stick at the lower left for phones: drag anywhere inside the zone, the stick starts where the thumb lands. Walks and drives like the keys.</summary>
    public class TouchStick : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
    {
        /// <summary>(sideways, forward) from -1 to 1; zero when nobody touches it.</summary>
        public static Vector2 Value { get; private set; }
        public static bool Held { get; private set; }
        public RectTransform ring, knob; public float radius = 56;
        Vector2 centre;

        void OnDisable() { Value = Vector2.zero; Held = false; }
        public void OnPointerDown(PointerEventData e)
        {
            Held = true; centre = e.position; ring.position = knob.position = e.position; ring.gameObject.SetActive(true);
        }
        public void OnDrag(PointerEventData e)
        {
            var d = (e.position - centre) / (radius * transform.lossyScale.x);
            Value = d.magnitude < .12f ? Vector2.zero : Vector2.ClampMagnitude(d, 1f);
            knob.position = centre + Vector2.ClampMagnitude(e.position - centre, radius * transform.lossyScale.x);
        }
        public void OnPointerUp(PointerEventData e) { Value = Vector2.zero; Held = false; ring.gameObject.SetActive(false); }

        public static TouchStick Make(Transform parent, Rect zone, System.Func<float, float, float, float, Color, int, RectTransform> unused = null)
        {
            var go = new GameObject("TouchStick", typeof(RectTransform)); var r = (RectTransform)go.transform; r.SetParent(parent, false);
            r.anchorMin = r.anchorMax = r.pivot = new Vector2(0, 1); r.anchoredPosition = new Vector2(zone.x, -zone.y); r.sizeDelta = zone.size;
            var area = go.AddComponent<Image>(); area.color = new Color(0, 0, 0, 0);
            var stick = go.AddComponent<TouchStick>();
            stick.ring = Circle(r, "Ring", 120, .22f); stick.knob = Circle(r, "Knob", 56, .55f); stick.ring.gameObject.SetActive(false);
            return stick;
        }
        static RectTransform Circle(Transform parent, string name, float size, float alpha)
        {
            var o = new GameObject(name, typeof(RectTransform)); var t = (RectTransform)o.transform; t.SetParent(parent, false); t.sizeDelta = new Vector2(size, size);
            var img = o.AddComponent<Image>(); img.color = new Color(.97f, .97f, .94f, alpha); img.raycastTarget = false;
            img.sprite = Resources.Load<Sprite>("UI/Knob") ?? Disc(); return t;
        }
        static Sprite disc;
        static Sprite Disc()
        {
            if (disc != null) return disc;
            const int n = 128; var t = new Texture2D(n, n, TextureFormat.RGBA32, false); var px = new Color32[n * n];
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) px[y * n + x] = new Color32(255, 255, 255, (byte)(255 * Mathf.Clamp01(n / 2f - Vector2.Distance(new Vector2(x + .5f, y + .5f), Vector2.one * n / 2) )));
            t.SetPixels32(px); t.Apply(); return disc = Sprite.Create(t, new Rect(0, 0, n, n), Vector2.one / 2);
        }
    }
}
