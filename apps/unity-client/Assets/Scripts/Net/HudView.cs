using System.Collections.Generic;
using System.Globalization;
using System.Text;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace ProjectLife.Net
{
    /// <summary>
    /// The approved interface (docs/design/ui): name of the place and wallet on top, the needs under it, the menu in a column on
    /// wide screens and in two columns on phones, one cream panel, and the dark bar with the action at hand. It only shows server
    /// data and sends requests; nothing here changes game state.
    /// </summary>
    public partial class HudView : MonoBehaviour
    {
        public LifeClient life; public ChatClient chat;
        /// <summary>True while the own character is inside the market (set by the bootstrap); only shows the shop, the server still checks.</summary>
        public System.Func<bool> inMarket;
        public static bool TypingInChat;
        static readonly CultureInfo Tr = new("tr-TR");

        // ---- colours and measures of the approved page (CSS pixels) ----
        static readonly Color Page = WorldArt.Hex("e5e8d9"), Ink = WorldArt.Hex("183d35"), Cream = WorldArt.Hex("f9f8ef"), Green = WorldArt.Hex("185b50"),
            Border = WorldArt.Hex("77968a"), Line = WorldArt.Hex("d9ddd2"), Bar = WorldArt.Hex("163e36"), Good = WorldArt.Hex("11665a"), Bad = WorldArt.Hex("b3402f");
        const float Touch = 44, Gap = 4;

        static readonly (string name, string label)[] Needs = {
            ("fullness","Tokluk"),("energy","Enerji"),("hydration","Su"),("health","Sağlık"),("hygiene","Hijyen"),
            ("happiness","Mutluluk"),("social","Sosyal"),("stress","Stres"),("motivation","Motivasyon") };
        static readonly (string key, string label)[] Menu = { ("chat","Sohbet"),("bag","Envanter"),("shop","Market"),("bank","Banka"),("goals","Görevler"),("shift","Vardiya"),("learn","Eğitim"),("job","İş"),("coop","Ortak"),("arena","Arena"),("estate","Mülk"),("map","Harita"),("settings","Ayarlar") };

        class Card { public RectTransform root, content; public float y, width; public string drawn; }
        readonly Dictionary<string, Card> cards = new();
        readonly Dictionary<string, (Image fill, Text text)> menu = new();
        /// <summary>Buttons by name ("use:water", "claim:work_1"), for tests.</summary>
        public readonly Dictionary<string, Button> Buttons = new();

        Canvas canvas; Camera cam; Font font, serif; Vector2 size; bool narrow; float scale, panelTop, left;
        string open; Text title, wallet, chatLog, note, heard; RectTransform needsRow, header, footer, noteBox, heardBox; Image[] fills; GameObject[] needItems; bool allNeeds;
        InputField input; string shownError; float errorUntil; int heardCount;

        public string NoteText => note != null ? note.text : "";
        public bool ShopAvailable => inMarket != null && inMarket();
        public bool ShopOpen => open == "shop"; public bool InventoryOpen => open == "bag"; public bool GoalsOpen => open == "goals";
        public string OpenPanel => open;
        public Canvas Canvas => canvas;
        public string WalletText => wallet != null ? wallet.text : null;
        public string ChatText => chatLog != null ? chatLog.text : null;
        public bool Narrow => narrow;

        void OnDestroy() { if (canvas != null) Destroy(canvas.gameObject); }

        public void Build(Camera camera)
        {
            LoadVolume(); cam = camera; font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            serif = Font.CreateDynamicFontFromOSFont(new[] { "Georgia", "Noto Serif", "Times New Roman" }, 32);
            if (FindFirstObjectByType<UnityEngine.EventSystems.EventSystem>() == null)
                new GameObject("EventSystem").AddComponent<UnityEngine.EventSystems.EventSystem>().gameObject.AddComponent<UnityEngine.InputSystem.UI.InputSystemUIInputModule>();
            canvas = new GameObject("HUD").AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceCamera; canvas.worldCamera = cam; canvas.planeDistance = cam.nearClipPlane + .05f;
            canvas.gameObject.AddComponent<GraphicRaycaster>();
            Arrange();
        }

        /// <summary>One CSS pixel of the design: from the pixel density on a phone, from the window elsewhere.</summary>
        float Scale(float w, float h) => Application.isMobilePlatform && Screen.dpi > 0 ? Screen.dpi / 163f : w < h ? w / 390f : h / 768f;

        void Arrange()
        {
            foreach (Transform t in canvas.transform) Destroy(t.gameObject);
            Buttons.Clear(); cards.Clear(); menu.Clear();
            size = new Vector2(cam.pixelWidth, cam.pixelHeight); scale = Scale(size.x, size.y); canvas.scaleFactor = scale;
            float w = size.x / scale, h = size.y / scale; narrow = w <= 600;
            { var stick = TouchStick.Make(canvas.transform, new Rect(0, size.y / scale * .45f, size.x / scale * .5f, size.y / scale * .55f)); stick.transform.SetAsFirstSibling(); }
            // Cut-outs and the home bar of a phone.
            var safe = Screen.safeArea; bool phone = Application.isMobilePlatform;
            float padTop = phone ? (Screen.height - safe.yMax) / scale : 0, padBottom = phone ? safe.yMin / scale : 0, padSide = phone ? Mathf.Max(safe.xMin, Screen.width - safe.xMax) / scale : 0;
            bool low = h < 480; float pad = narrow ? 16 : 20; left = pad + padSide; float inner = w - left * 2;

            // Header: the page colour behind it keeps the text readable over the world.
            float head = low ? 56 : narrow ? 104 : 108;
            header = Box("Header", canvas.transform, 0, 0, w, head + padTop, WithAlpha(Page, .94f), 0);
            headHeight0 = head + padTop;
            title = Label(header, "", left, padTop + (narrow ? 12 : 10), low ? inner * .34f : inner * .68f, 40, narrow || low ? 28 : 34, Ink, TextAnchor.MiddleLeft, serif);
            title.horizontalOverflow = HorizontalWrapMode.Overflow;
            wallet = Label(header, "₺ …", left + inner - 170, padTop + (narrow ? 12 : 10), 170, 40, narrow ? 21 : 24, Ink, TextAnchor.MiddleRight); wallet.fontStyle = FontStyle.Bold;
            needsRow = Empty("Needs", header, left + (low ? inner * .36f : 0), padTop + (low ? 6 : 56), low ? inner * .42f : inner, 44);
            BuildNeeds();

            // Menu and panel.
            float top = head + padTop + (low ? 8 : 16), bottom = h - padBottom - (low ? 8 : 16), navWidth = narrow ? inner : 200, cell = narrow ? (inner - Gap) / 2 : navWidth, row = low ? 40 : Touch;
            for (int i = 0; i < Menu.Length; i++)
            {
                var (key, label) = Menu[i]; float x = narrow ? left + i % 2 * (cell + Gap) : left, y = top + (narrow ? i / 2 : i) * (row + Gap);
                var b = Press(canvas.transform, label, x, y, cell, row, () => Toggle(key), "open:" + key, false);
                menu[key] = (b.targetGraphic as Image, b.GetComponentInChildren<Text>());
            }
            float panelX = narrow ? left : left + navWidth + 20; panelTop = narrow ? top + (Menu.Length + 1) / 2 * (row + Gap) + 12 : top;
            float panelWidth = narrow ? inner : Mathf.Min(480, inner - navWidth - 20), footHeight = low ? 52 : 72;
            foreach (var (key, _) in Menu) MakeCard(key, panelX, panelTop, panelWidth, bottom - panelTop - (low ? 0 : footHeight + 12));
            MakeCard("garage", panelX, panelTop, panelWidth, bottom - panelTop - (low ? 0 : footHeight + 12));
            BuildChat(); BuildGarage();

            // The action at hand.
            float footWidth = narrow ? inner : Mathf.Min(520, inner), footX = narrow ? left : low ? left + inner - footWidth : (w - footWidth) / 2;
            footer = Box("Footer", canvas.transform, footX, bottom - footHeight, footWidth, footHeight, Bar, 12);
            var kbd = Box("Key", footer, 14, (footHeight - 28) / 2, 28, 28, Color.white, 5); Label(kbd, "E", 0, 0, 28, 28, 14, Ink, TextAnchor.MiddleCenter);
            prompt = Label(footer, "", 54, 0, footWidth - 54 - 124, footHeight, 16, Color.white, TextAnchor.MiddleLeft);
            interaction = Press(footer, "Etkileşim", footWidth - 14 - 100, (footHeight - Mathf.Min(Touch, footHeight - 8)) / 2, 100, Mathf.Min(Touch, footHeight - 8), Interact, "interact", false);

            // What people nearby say while the chat is closed, and answers of the server.
            float noteY = bottom - footHeight - 12;
            noteBox = Box("Note", canvas.transform, footX, noteY - 40, footWidth, 40, Cream, 8); note = Label(noteBox, "", 14, 0, footWidth - 28, 40, 15, Bad, TextAnchor.MiddleLeft);
            heardBox = Box("Heard", canvas.transform, narrow ? left : left + navWidth + 20, narrow ? panelTop : top, narrow ? inner : 360, 40, WithAlpha(Cream, .95f), 8); heard = Label(heardBox, "", 14, 0, (narrow ? inner : 360) - 28, 40, 15, Ink, TextAnchor.MiddleLeft);
            noteBox.gameObject.SetActive(false); heardBox.gameObject.SetActive(false);
            shown = default; ShowAction(); Show(open);
        }

        void BuildNeeds()
        {
            fills = new Image[Needs.Length]; needItems = new GameObject[Needs.Length];
            for (int i = 0; i < Needs.Length; i++)
            {
                var item = Empty(Needs[i].name, needsRow, 0, 0, 92, 44); needItems[i] = item.gameObject;
                Label(item, Needs[i].label, 0, 0, 92, 22, 15, Ink, TextAnchor.MiddleLeft);
                var back = Box("meter", item, 0, 26, 92, 8, Border, 4); var inner = Box("inner", back, 1, 1, 90, 6, Color.white, 3);
                fills[i] = Box("fill", inner, 0, 0, 90, 6, Good, 3).GetComponent<Image>();
            }
            var tap = needsRow.gameObject.AddComponent<Image>(); tap.color = Color.clear;
            var b = needsRow.gameObject.AddComponent<Button>(); b.transition = Selectable.Transition.None; b.onClick.AddListener(() => allNeeds = !allNeeds); Buttons["needs"] = b;
        }

        /// <summary>Tokluk, Enerji and Su always, the others when they need attention or after a tap on the row.</summary>
        void PlaceNeeds(LifeSummary l)
        {
            double[] v = { l.fullness, l.energy, l.hydration, l.health, l.hygiene, l.happiness, l.social, l.stress, l.motivation };
            float room = needsRow.sizeDelta.x, step = narrow ? Mathf.Max(98, (room - 92) / 2) : 106; int place = 0, fit = Mathf.Max(3, Mathf.FloorToInt((room - 92) / step + .01f) + 1);
            for (int i = 0; i < Needs.Length; i++)
            {
                float f = Mathf.Clamp01((float)(v[i] / 100.0)); bool bad = Needs[i].name == "stress" ? f > .7f : f < .25f;   // stress is bad when high, everything else when low
                fills[i].rectTransform.sizeDelta = new Vector2(90 * f, 6); fills[i].color = bad ? Bad : Good;
                bool visible = i < 3 || allNeeds || bad && place < fit;
                needItems[i].SetActive(visible); if (!visible) continue;
                ((RectTransform)needItems[i].transform).anchoredPosition = new Vector2(place % fit * step, -(place / fit) * 42); place++;
            }
            float more = (Mathf.Max(1, Mathf.CeilToInt(place / (float)fit)) - 1) * 42;
            header.sizeDelta = new Vector2(header.sizeDelta.x, headHeight0 + more);
            if (more > 0) header.SetAsLastSibling();
        }
        float headHeight0;

        // ---- panels ----
        void MakeCard(string key, float x, float y, float w, float max)
        {
            var root = Box("Panel " + key, canvas.transform, x, y, w, 120, Cream, 14); root.gameObject.AddComponent<RectMask2D>();
            var content = Empty("content", root, 0, 0, w, 120);
            var scroll = root.gameObject.AddComponent<ScrollRect>(); scroll.content = content; scroll.horizontal = false; scroll.movementType = ScrollRect.MovementType.Clamped; scroll.viewport = root;
            cards[key] = new Card { root = root, content = content, width = w }; root.gameObject.SetActive(false); limits[key] = max;
        }
        readonly Dictionary<string, float> limits = new();

        bool Fresh(string panel, string state, out Card card)
        {
            card = cards[panel];
            if (card.drawn == state) return false;
            card.drawn = state; card.y = 20;
            foreach (Transform t in card.content) Destroy(t.gameObject);
            return true;
        }
        void Heading(Card c, string text) { var t = Label(c.content, text, 20, c.y, c.width - 40, 28, 22, Ink, TextAnchor.MiddleLeft); t.fontStyle = FontStyle.Bold; c.y += 40; }
        void Says(Card c, string text, float height = 24) { Label(c.content, text, 20, c.y, c.width - 40, height, 15, Ink, TextAnchor.UpperLeft); c.y += height + 6; }
        /// <summary>A line of a list; with `act` a button stands at its end.</summary>
        void Row(Card c, string text, string button = null, UnityEngine.Events.UnityAction act = null, string key = null, bool enabled = true, string small = null)
        {
            float bw = button == null ? 0 : 104;
            Label(c.content, text, 20, c.y + (small == null ? 6 : 2), c.width - 40 - bw - 8, small == null ? 40 : 28, 16, Ink, TextAnchor.MiddleLeft);
            if (small != null) Label(c.content, small, 20, c.y + 28, c.width - 40 - bw - 8, 20, 13, WithAlpha(Ink, .75f), TextAnchor.MiddleLeft);
            if (button != null) { var b = Press(c.content, button, c.width - 20 - bw, c.y + 4, bw, Touch, act, key, true); b.interactable = enabled; if (!enabled) (b.targetGraphic as Image).color = WithAlpha(Green, .45f); }
            Box("line", c.content, 20, c.y + 52, c.width - 40, 1, Line, 0); c.y += 54;
        }
        void Pair(Card c, string a, UnityEngine.Events.UnityAction first, string keyA, string b, UnityEngine.Events.UnityAction second, string keyB)
        {
            float w = (c.width - 48) / 2; Press(c.content, a, 20, c.y, w, Touch, first, keyA, true); Press(c.content, b, 28 + w, c.y, w, Touch, second, keyB, true); c.y += Touch + 8;
        }
        void Done(string panel, Card c)
        {
            float full = c.y + 14; c.content.sizeDelta = new Vector2(c.width, full);
            c.root.sizeDelta = new Vector2(c.width, Mathf.Min(full, limits[panel]));
        }
        void Forget(string prefix) { foreach (var old in new List<string>(Buttons.Keys)) if (old.StartsWith(prefix)) Buttons.Remove(old); }

        void BuildChat()
        {
            var c = cards["chat"]; c.y = 20; Heading(c, "Mahalle sohbeti");
            var log = Empty("log", c.content, 20, c.y, c.width - 40, 108); log.gameObject.AddComponent<RectMask2D>();
            chatLog = Label(log, "", 0, 0, c.width - 40, 108, 15, Ink, TextAnchor.LowerLeft); chatLog.supportRichText = true; c.y += 116;
            var back = Box("Input", c.content, 20, c.y, c.width - 40, Touch, Border, 8); var field = Box("fill", back, 1, 1, c.width - 42, Touch - 2, Color.white, 8);
            var inText = Label(field, "", 12, 0, c.width - 66, Touch - 2, 16, Ink, TextAnchor.MiddleLeft); var hint = Label(field, "Mesaj yaz (yakındakiler duyar)", 12, 0, c.width - 66, Touch - 2, 16, WithAlpha(Ink, .6f), TextAnchor.MiddleLeft);
            input = field.gameObject.AddComponent<InputField>(); input.textComponent = inText; input.placeholder = hint; inText.supportRichText = false;
            input.onEndEdit.AddListener(text =>
            {
                TypingInChat = false;
                if (!string.IsNullOrWhiteSpace(text) && chat != null) _ = chat.SendText("nearby", text.Trim());
                input.text = "";
            });
            c.y += Touch + 8;
            // Ready phrases: the only way to talk for characters under 18 (the server enforces the age rule).
            var said = GameConfig.Data.phrases; float w = (c.width - 48) / 2;
            for (int i = 0; i < said.Length; i++)
            {
                int index = i; Press(c.content, said[i], 20 + i % 2 * (w + 8), c.y, w, Touch, () => { if (chat != null) _ = chat.SendPhrase("nearby", index); }, "say:" + i, false, 14);
                if (i % 2 == 1 || i == said.Length - 1) c.y += Touch + 6;
            }
            Done("chat", c);
        }

        void DrawShop()
        {
            bool here = ShopAvailable;
            if (!Fresh("shop", here.ToString(), out var c)) return;
            Heading(c, "Çınar Market");
            foreach (var item in GameConfig.Data.products) Row(c, item.name + " · " + Money(item.priceMinor), "Satın al", () => _ = life.Buy(item.sku), "buy:" + item.sku, here);
            if (!here) Says(c, "Satın almak için marketin içinde olmalısın.", 40);
            Done("shop", c);
        }

        void DrawBank(LifeSummary l)
        {
            if (!Fresh("bank", l.balanceMinor + ":" + l.bankBalanceMinor, out var c)) return;
            Heading(c, "Mahalle bankası"); Row(c, "Cüzdan · " + Money(l.balanceMinor)); Row(c, "Hesap bakiyesi · " + Money(l.bankBalanceMinor)); c.y += 8;
            Pair(c, "₺50 yatır", () => _ = life.Deposit(5000), "bank:deposit", "₺50 çek", () => _ = life.Withdraw(5000), "bank:withdraw");
            Pair(c, "Hepsini yatır", () => { var now = life.Current; if (now != null && now.balanceMinor > 0) _ = life.Deposit(System.Math.Min(now.balanceMinor, 100_000_000)); }, "bank:depositAll",
                "Hepsini çek", () => { var now = life.Current; if (now != null && now.bankBalanceMinor > 0) _ = life.Withdraw(System.Math.Min(now.bankBalanceMinor, 100_000_000)); }, "bank:withdrawAll");
            Done("bank", c);
        }

        // Rows are rebuilt only when the data they show changes, so a click is never lost to a rebuild.
        void DrawBag(LifeSummary l)
        {
            var stacks = l.inventory ?? new InventoryStack[0]; var key = new StringBuilder("k");
            foreach (var s in stacks) key.Append(s.sku).Append(s.quantity).Append(';');
            if (!Fresh("bag", key.ToString(), out var c)) return;
            Forget("use:"); Heading(c, "Envanter");
            if (stacks.Length == 0) Says(c, "Çantan boş. Marketten bir şeyler alabilirsin.", 40);
            foreach (var stack in stacks) Row(c, GameConfig.ProductName(stack.sku) + " × " + stack.quantity, "Kullan", () => _ = life.Consume(stack.sku), "use:" + stack.sku);
            Done("bag", c);
        }

        void DrawGoals(GoalState g)
        {
            var key = new StringBuilder("k");
            foreach (var goal in g.goals) key.Append(goal.id).Append(goal.period).Append(goal.progress).Append(goal.claimed).Append(';');
            if (!Fresh("goals", key.ToString(), out var c)) return;
            Forget("claim:"); Heading(c, "Günün görevleri");
            foreach (var goal in g.goals)
            {
                var small = (goal.period == "day" ? "Bugün" : "Bu hafta") + " · " + (goal.claimed ? "Tamamlandı" : goal.progress + " / " + goal.target) + " · " + Money(goal.rewardMinor);
                if (!goal.claimed && goal.progress >= goal.target) Row(c, goal.title, "Ödülü al", () => _ = life.ClaimGoal(goal.id), "claim:" + goal.id, true, small); else Row(c, goal.title, small: small);
            }
            Done("goals", c);
        }

        void BuildGarage()
        {
            var c = cards["garage"]; c.y = 20; Heading(c, "Araç kirala"); Says(c, "Ücretli araçlara vergi eklenebilir.");
            foreach (var rental in GameConfig.Data.rentals) Row(c, rental.name + " · " + (rental.feeMinor == 0 ? "Ücretsiz" : Money(rental.feeMinor)), "Kirala", () => Rent(rental.id), "rent:" + rental.id);
            Done("garage", c);
        }

        void Toggle(string key) { Show(open == key ? null : key); if (open != null) life?.RefreshSoon(); }
        void Show(string key)
        {
            open = key;   // one panel at a time
            foreach (var (name, card) in cards) card.root.gameObject.SetActive(name == key);
            foreach (var (name, b) in menu) { b.fill.color = name == key ? Green : Cream; b.text.color = name == key ? Color.white : Ink; }
            if (key != "chat" && input != null && input.isFocused) input.DeactivateInputField();
        }

        // ---- pieces ----
        static Color WithAlpha(Color c, float a) { c.a = a; return c; }
        static string Money(long minor) => "₺" + (minor / 100.0).ToString(minor % 100 == 0 ? "N0" : "N2", Tr);
        static readonly Dictionary<int, Sprite> corners = new();
        /// <summary>A white rounded square that stretches between its corners; drawn at 4 pixels per unit so it stays sharp on a phone.</summary>
        static Sprite Rounded(int radius)
        {
            if (corners.TryGetValue(radius, out var known) && known != null) return known;
            int r = radius * 4, n = r * 2 + 4; var t = new Texture2D(n, n, TextureFormat.RGBA32, false) { name = "Rounded " + radius, wrapMode = TextureWrapMode.Clamp }; var px = new Color32[n * n];
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
            {
                float dx = Mathf.Max(0, Mathf.Max(r - x - .5f, x + .5f - (n - r))), dy = Mathf.Max(0, Mathf.Max(r - y - .5f, y + .5f - (n - r)));
                px[y * n + x] = new Color32(255, 255, 255, (byte)(255 * Mathf.Clamp01(r - Mathf.Sqrt(dx * dx + dy * dy) + .5f)));
            }
            t.SetPixels32(px); t.Apply();
            return corners[radius] = Sprite.Create(t, new Rect(0, 0, n, n), Vector2.one / 2, 400, 0, SpriteMeshType.FullRect, Vector4.one * (r + 1));
        }

        static RectTransform Empty(string name, Transform parent, float x, float y, float w, float h)
        {
            var r = new GameObject(name, typeof(RectTransform)).GetComponent<RectTransform>(); r.SetParent(parent, false);
            r.anchorMin = r.anchorMax = r.pivot = new Vector2(0, 1); r.anchoredPosition = new Vector2(x, -y); r.sizeDelta = new Vector2(w, h); return r;
        }
        static RectTransform Box(string name, Transform parent, float x, float y, float w, float h, Color c, int radius)
        {
            var r = Empty(name, parent, x, y, w, h); var img = r.gameObject.AddComponent<Image>(); img.color = c;
            if (radius > 0) { img.sprite = Rounded(radius); img.type = Image.Type.Sliced; img.pixelsPerUnitMultiplier = 1; }
            return r;
        }
        Text Label(Transform parent, string text, float x, float y, float w, float h, int size, Color c, TextAnchor anchor, Font f = null)
        {
            var t = Empty("Text", parent, x, y, w, h).gameObject.AddComponent<Text>(); t.font = f != null ? f : font; t.fontSize = size; t.text = text; t.color = c; t.alignment = anchor;
            t.horizontalOverflow = HorizontalWrapMode.Wrap; t.verticalOverflow = VerticalWrapMode.Overflow; t.raycastTarget = false; return t;
        }
        Button Press(Transform parent, string text, float x, float y, float w, float h, UnityEngine.Events.UnityAction act, string key, bool primary, int size = 16)
        {
            var edge = Box(key, parent, x, y, w, h, Border, 8); var fill = Box("fill", edge, 1, 1, w - 2, h - 2, primary ? Green : Cream, 8);
            var b = edge.gameObject.AddComponent<Button>(); b.targetGraphic = fill.GetComponent<Image>(); b.onClick.AddListener(act);
            bool menuItem = key.StartsWith("open:"); Label(fill, text, menuItem ? 14 : 6, 0, w - (menuItem ? 28 : 14), h - 2, size, primary ? Color.white : Ink, menuItem ? TextAnchor.MiddleLeft : TextAnchor.MiddleCenter);
            Buttons[key] = b; return b;
        }

        static string Refusal(string code) => code switch
        {
            "INSUFFICIENT_FUNDS" => "Paran yetmiyor.",
            "PROPERTY_SMALL_WORKS" => "Önce küçük geliştirmeleri (3 seviyeye kadar) yap.",
            "JOB_EXISTS" => "Zaten bir mesleğin var; önce işten ayrıl.",
            "JOB_NEEDS" => "Bu meslek için gereken belge ya da deneyim eksik.",
            "SHIFT_CLOSED" => "Açık bir vardiyan yok.",
            "SHIFT_DONE" => "Bugünkü vardiyanı tamamladın.",
            "OFF_HOURS" => "Şu an bu mesleğin çalışma saati değil.",
            "DUTY_ACTIVE" => "Önce süren görevi bitir.",
            "COOP_WAIT" => "Biraz bekle, sonraki koliyi birazdan taşıyabilirsin.",
            "COOP_SHARE_DONE" => "Payına düşeni tamamladın; ortağını bekle.",
            "COOP_SHARE_OPEN" => "Ödül için önce kendi payını tamamlamalısın.",
            "COOP_PARTNER_MISSING" => "Görev bitmedi: en az iki oyuncunun payını tamamlaması gerekiyor.",
            "COOP_CLAIMED" => "Ödülünü zaten aldın.",
            "ARENA_ADULTS_ONLY" => "Arena yalnızca 18 yaş ve üzeri içindir.",
            "ARENA_IN_MATCH" => "Zaten bir arena maçındasın.",
            "ARENA_MATCH_GONE" => "Bu maç artık yok ya da dolu.",
            "ARENA_WAIT" => "Bir sonraki vuruş için biraz bekle.",
            "ARENA_WAITING" => "Rakip henüz gelmedi.",
            "ARENA_NO_MATCH" => "Açık bir maçın yok.",
            "ARENA_ACTIVE" => "Maç başladı; teslim olabilirsin ama geri çekemezsin.",
            "RECOVERING" => "Dinleniyorsun; süre bitince tekrar dövüşebilir ve çalışabilirsin.",
            "ARENA_OWN_MATCH" => "Kendi açtığın maçı kabul edemezsin.",
            "UPGRADE_OPEN" => "Bu bina için zaten açık bir proje var.",
            "UPGRADE_MISSING" => "Bu bina için açık proje yok.",
            "UPGRADE_OVER" => "Projenin kalan tutarından fazlasını yatıramazsın.",
            "PROPERTY_MAX_LEVEL" => "Bina en yüksek seviyede.",
            "PROPERTY_NOT_OWNER" => "Bu işlemi yalnız binanın sahibi yapabilir.",
            "WRONG_PLACE" => "Bunun için doğru yerde olmalısın (market, iş bulma merkezi, iş yeri…).",
            "WRONG_SHELF" => "Yanlış raf, tekrar bak.",
            "WORK_EARLY" => "Biraz daha çalış, sonra bitir.",
            "STOCK_INCOMPLETE" => "Daha dizilecek koli var.",
            "ITEM_MISSING" => "Bu ürün envanterinde yok.",
            "NEEDS_FULL" => "Buna şu an ihtiyacın yok.",
            "GOAL_OPEN" => "Görev henüz tamamlanmadı.",
            "GOAL_CLAIMED" => "Ödül zaten alındı.",
            "WALLET_LIMIT" => "Cüzdan sınırı dolu.",
            "WRONG_PRICE" => "Etiket doğru değil, listeye tekrar bak.",
            "WORK_ACTIVE" or "DELIVERY_ACTIVE" or "BARBER_ACTIVE" or "OFFICE_ACTIVE" or "CONSTRUCTION_ACTIVE" => "Önce açık olan işi bitir.",
            "NEEDS_LOW" => "Çok yorgunsun ya da açsın; önce dinlen.",
            "COURSE_NEEDS" => "Bu kurs için önce başka bir belge gerekiyor.",
            "COURSE_DONE" => "Bu belgeyi zaten aldın.",
            "LESSON_EARLY" => "Ders daha bitmedi, biraz bekle.",
            "LESSON_DAY_FULL" => "Bugünlük ders hakkın doldu, yarın devam et.",
            "STUDY_TIRED" => "Ders için fazla yorgunsun; önce dinlen.",
            "LESSONS_LEFT" => "Sınav için önce bütün dersleri bitir.",
            "LESSON_ACTIVE" or "EXAM_ACTIVE" or "ACTIVITY_ACTIVE" or "STUDY_ACTIVE" => "Önce açık olan işi bitir.",
            "TOO_YOUNG" => "Bu iş için henüz yaşın tutmuyor.",
            "DELIVERY_ADDRESS" => "Bu adres sana verilen adres değil.",
            "OFFICE_FOLDER" => "Belge bu klasöre ait değil.",
            "OFFICE_INCOMPLETE" => "Önce tüm belgeleri dağıt.",
            "OFFICE_RANK_REQUIRED" or "WORK_RANK_REQUIRED" or "SKILL_REQUIRED" => "Bu iş için biraz daha deneyim gerekiyor.",
            "STOCK_CHANGED" => "Sıradaki ürün değişti, listeye tekrar bak.",
            "BARBER_WRONG_STYLE" => "Müşterinin istediği kesim bu değil.",
            "BARBER_WRONG_TOOL" => "Bu adımda başka bir alet gerekiyor.",
            "BARBER_EARLY" or "CONSTRUCTION_EARLY" or "DELIVERY_EARLY" or "OFFICE_EARLY" => "Biraz bekle, henüz hazır değil.",
            "BARBER_STEPS_REQUIRED" => "Önce kesimin tüm adımlarını bitir.",
            "BARBER_STYLE_REQUIRED" => "Önce müşterinin istediği kesimi seç.",
            "CONSTRUCTION_MATERIAL" => "Sıradaki malzeme bu değil.",
            "CONSTRUCTION_CARRYING" => "Zaten malzeme taşıyorsun.",
            "CONSTRUCTION_PICK_FIRST" => "Önce depodan malzemeyi al.",
            _ => "İşlem yapılamadı (" + code + ")",
        };

        void Update()
        {
            if (canvas == null) return;
            if (cam.pixelWidth != (int)size.x || cam.pixelHeight != (int)size.y) Arrange();   // another window size, or the phone was turned
            TypingInChat = input != null && input.isFocused;
            if (!TypingInChat && Keyboard.current is { } keys)
            {
                if (keys.enterKey.wasPressedThisFrame) { Show("chat"); input.ActivateInputField(); }
                if (keys.iKey.wasPressedThisFrame) Toggle("bag");
                if (keys.gKey.wasPressedThisFrame) Toggle("goals");
                if (keys.bKey.wasPressedThisFrame) Toggle("bank");
                if (keys.mKey.wasPressedThisFrame) Toggle("shop");
                if (keys.vKey.wasPressedThisFrame) Toggle("shift");
                if (keys.escapeKey.wasPressedThisFrame) Show(null);
            }
            UpdateInteractions();
            title.text = world != null ? world.PlaceName : "";
            var l = life?.Current;
            if (l != null) { wallet.text = Money(l.balanceMinor); PlaceNeeds(l); DrawBag(l); DrawTrades(l); DrawLearn(l); DrawEstate(l); DrawJob(l); DrawCoop(l); DrawArena(l); DrawBank(l); }
            DrawShop(); DrawSettings(); if (open == "map") DrawMap();
            if (life?.Goals != null) DrawGoals(life.Goals);
            if (life?.ActionError != shownError) { shownError = life?.ActionError; errorUntil = Time.realtimeSinceStartup + 4f; }
            note.text = Time.unscaledTime < interactionNoteUntil ? interactionNote : shownError != null && Time.realtimeSinceStartup < errorUntil ? Refusal(shownError) : life?.Error != null ? "Veri alınamadı" : "";
            noteBox.gameObject.SetActive(note.text != "");
            if (chat != null) DrawTalk();
        }

        float heardUntil;
        void DrawTalk()
        {
            var sb = new StringBuilder();
            foreach (var e in chat.Log) sb.Append("<b>").Append(Plain(e.name)).Append("</b> · ").Append(Plain(e.text)).Append('\n');
            if (chat.LastError != null) sb.Append("<color=#b3402f>").Append(Plain(chat.LastError)).Append("</color>");
            chatLog.text = sb.ToString();
            if (chat.Log.Count != heardCount)
            {
                heardCount = chat.Log.Count;
                if (heardCount > 0) { var last = chat.Log[heardCount - 1]; heard.text = last.name + " · " + last.text; heardUntil = Time.unscaledTime + 6; }
            }
            heardBox.gameObject.SetActive(open == null && Time.unscaledTime < heardUntil);
        }
        /// <summary>Other people's words must not be read as text mark-up.</summary>
        static string Plain(string text) => text?.Replace("<", "‹").Replace(">", "›");
    }
}
