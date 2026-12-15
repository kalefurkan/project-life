using System.Globalization;
using System.Text;
using UnityEngine;
using UnityEngine.UI;

namespace ProjectLife.Net
{
    /// <summary>
    /// First in-game HUD (uGUI, built in code, placeholder styling): wallet, the nine needs as bars, and the city chat.
    /// It only shows server data and sends chat; nothing here changes game state.
    /// </summary>
    public class HudView : MonoBehaviour
    {
        public LifeClient life; public ChatClient chat;
        public static bool TypingInChat;
        Text wallet, chatLog, status; InputField input; Image[] fills; Text[] needLabels; Canvas canvas;
        static readonly (string name, string label)[] Needs = {
            ("fullness","Tokluk"),("hydration","Su"),("energy","Enerji"),("health","Sağlık"),("hygiene","Hijyen"),
            ("happiness","Mutluluk"),("social","Sosyal"),("stress","Stres"),("motivation","Motivasyon") };
        static readonly CultureInfo Tr = new("tr-TR");

        public Canvas Canvas => canvas;
        public string WalletText => wallet != null ? wallet.text : null;
        public string ChatText => chatLog != null ? chatLog.text : null;

        public void Build(Camera cam)
        {
            var font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            canvas = new GameObject("HUD").AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceCamera; canvas.worldCamera = cam; canvas.planeDistance = 1f;
            var scaler = canvas.gameObject.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize; scaler.referenceResolution = new Vector2(960, 540);
            canvas.gameObject.AddComponent<GraphicRaycaster>();
            if (FindFirstObjectByType<UnityEngine.EventSystems.EventSystem>() == null)
                new GameObject("EventSystem").AddComponent<UnityEngine.EventSystems.EventSystem>().gameObject.AddComponent<UnityEngine.InputSystem.UI.InputSystemUIInputModule>();

            var panel = Panel("Needs", new Vector2(0, 1), new Vector2(0, 1), new Vector2(10, -10), new Vector2(210, 200), new Color(0, 0, 0, 0.45f));
            wallet = Label(panel, font, "₺ …", 20, new Vector2(8, -6), new Vector2(194, 26), TextAnchor.UpperLeft);
            fills = new Image[Needs.Length]; needLabels = new Text[Needs.Length];
            for (int i = 0; i < Needs.Length; i++)
            {
                float y = -38 - i * 17;
                needLabels[i] = Label(panel, font, Needs[i].label, 12, new Vector2(8, y), new Vector2(80, 16), TextAnchor.MiddleLeft);
                var back = Panel("bar", panel, new Vector2(0, 1), new Vector2(0, 1), new Vector2(92, y - 3), new Vector2(108, 10), new Color(1, 1, 1, 0.18f));
                fills[i] = Panel("fill", back.transform, new Vector2(0, 0), new Vector2(0, 1), Vector2.zero, new Vector2(108, 0), new Color(0.3f, 0.8f, 0.4f)).GetComponent<Image>();
                fills[i].rectTransform.anchorMax = new Vector2(0, 1); fills[i].rectTransform.pivot = new Vector2(0, 0.5f);
            }
            status = Label(canvas.transform, font, "", 11, new Vector2(10, -214), new Vector2(210, 16), TextAnchor.UpperLeft, new Vector2(0, 1));

            var box = Panel("Chat", new Vector2(0, 0), new Vector2(0, 0), new Vector2(10, 10), new Vector2(360, 150), new Color(0, 0, 0, 0.45f));
            chatLog = Label(box, font, "", 12, new Vector2(8, 34), new Vector2(344, 108), TextAnchor.LowerLeft, new Vector2(0, 0));
            var field = Panel("InputBack", box, new Vector2(0, 0), new Vector2(0, 0), new Vector2(8, 6), new Vector2(344, 24), new Color(1, 1, 1, 0.9f));
            var inText = Label(field.transform, font, "", 13, new Vector2(6, 0), new Vector2(332, 24), TextAnchor.MiddleLeft, new Vector2(0, 0)); inText.color = Color.black;
            var hint = Label(field.transform, font, "Enter: yaz (yakındakiler duyar)", 12, new Vector2(6, 0), new Vector2(332, 24), TextAnchor.MiddleLeft, new Vector2(0, 0)); hint.color = new Color(0, 0, 0, 0.4f);
            input = field.gameObject.AddComponent<InputField>(); input.textComponent = inText; input.placeholder = hint;
            input.onEndEdit.AddListener(text =>
            {
                TypingInChat = false;
                if (!string.IsNullOrWhiteSpace(text) && chat != null) _ = chat.SendText("nearby", text.Trim());
                input.text = "";
            });
        }

        Transform Panel(string name, Vector2 amin, Vector2 amax, Vector2 pos, Vector2 size, Color c) => Panel(name, canvas.transform, amin, amax, pos, size, c).transform;
        static Image Panel(string name, Transform parent, Vector2 amin, Vector2 amax, Vector2 pos, Vector2 size, Color c)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Image)); go.transform.SetParent(parent, false);
            var r = (RectTransform)go.transform; r.anchorMin = amin; r.anchorMax = amax; r.pivot = amin; r.anchoredPosition = pos; r.sizeDelta = size;
            var img = go.GetComponent<Image>(); img.color = c; return img;
        }
        static Text Label(Transform parent, Font font, string text, int size, Vector2 pos, Vector2 box, TextAnchor anchor, Vector2? corner = null)
        {
            var go = new GameObject("Text", typeof(RectTransform), typeof(Text)); go.transform.SetParent(parent, false);
            var r = (RectTransform)go.transform; var a = corner ?? new Vector2(0, 1); r.anchorMin = a; r.anchorMax = a; r.pivot = a; r.anchoredPosition = pos; r.sizeDelta = box;
            var t = go.GetComponent<Text>(); t.font = font; t.fontSize = size; t.text = text; t.color = Color.white; t.alignment = anchor; t.horizontalOverflow = HorizontalWrapMode.Wrap; t.verticalOverflow = VerticalWrapMode.Overflow;
            return t;
        }

        void Update()
        {
            if (canvas == null) return;
            TypingInChat = input != null && input.isFocused;
            if (!TypingInChat && UnityEngine.InputSystem.Keyboard.current is { } k && k.enterKey.wasPressedThisFrame) input.ActivateInputField();
            var l = life?.Current;
            if (l != null)
            {
                wallet.text = "₺ " + (l.balanceMinor / 100.0).ToString("N2", Tr);
                double[] v = { l.fullness, l.hydration, l.energy, l.health, l.hygiene, l.happiness, l.social, l.stress, l.motivation };
                for (int i = 0; i < Needs.Length; i++)
                {
                    float f = Mathf.Clamp01((float)(v[i] / 100.0));
                    fills[i].rectTransform.sizeDelta = new Vector2(108 * f, 0);
                    // Stress is bad when high; everything else is bad when low.
                    bool bad = Needs[i].name == "stress" ? f > 0.7f : f < 0.25f;
                    fills[i].color = bad ? new Color(0.9f, 0.3f, 0.25f) : new Color(0.3f, 0.8f, 0.4f);
                }
            }
            status.text = life?.Error != null ? "Veri alınamadı" : "";
            if (chat != null)
            {
                var sb = new StringBuilder();
                foreach (var e in chat.Log) sb.Append("<b>").Append(e.name).Append("</b>: ").Append(e.text).Append('\n');
                if (chat.LastError != null) sb.Append("<color=#ff8080>").Append(chat.LastError).Append("</color>");
                chatLog.supportRichText = true; chatLog.text = sb.ToString();
            }
        }
    }
}
