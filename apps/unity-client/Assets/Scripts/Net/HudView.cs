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
    public partial class HudView : MonoBehaviour
    {
        public LifeClient life; public ChatClient chat;
        /// <summary>True while the own character is inside the market (set by the bootstrap); only shows the shop, the server still checks.</summary>
        public System.Func<bool> inMarket;
        Transform shop; GameObject shopButton;
        public bool ShopOpen => shop != null && shop.gameObject.activeSelf;
        public bool ShopAvailable => shopButton != null && shopButton.activeSelf;
        public static bool TypingInChat;
        Text wallet, chatLog, status; InputField input; Image[] fills; Text[] needLabels; Canvas canvas;
        static readonly (string name, string label)[] Needs = {
            ("fullness","Tokluk"),("hydration","Su"),("energy","Enerji"),("health","Sağlık"),("hygiene","Hijyen"),
            ("happiness","Mutluluk"),("social","Sosyal"),("stress","Stres"),("motivation","Motivasyon") };
        static readonly CultureInfo Tr = new("tr-TR");

        string shownError; float errorUntil; Transform work; string workKey; Transform bag, goalPanel, bank; Text bankText; Text actionNote; string bagKey, goalKey;
        /// <summary>Buttons by name ("use:water", "claim:work_1"), for tests.</summary>
        public readonly System.Collections.Generic.Dictionary<string, Button> Buttons = new();
        public bool InventoryOpen => bag != null && bag.gameObject.activeSelf;
        public bool GoalsOpen => goalPanel != null && goalPanel.gameObject.activeSelf;
        public Canvas Canvas => canvas;
        public string WalletText => wallet != null ? wallet.text : null;
        public string ChatText => chatLog != null ? chatLog.text : null;

        void OnDestroy() { if (canvas != null) Destroy(canvas.gameObject); }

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

            BuildInteractions(font);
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

            Button(canvas.transform, font, "Envanter (I)", new Vector2(1, 1), new Vector2(-10, -10), new Vector2(120, 26), () => Toggle(bag), "open:bag");
            Button(canvas.transform, font, "Görevler (G)", new Vector2(1, 1), new Vector2(-138, -10), new Vector2(120, 26), () => Toggle(goalPanel), "open:goals");
            bag = Panel("Inventory", new Vector2(1, 1), new Vector2(1, 1), new Vector2(-10, -44), new Vector2(320, 260), new Color(0, 0, 0, 0.6f));
            goalPanel = Panel("Goals", new Vector2(1, 1), new Vector2(1, 1), new Vector2(-10, -44), new Vector2(320, 300), new Color(0, 0, 0, 0.6f));
            bag.gameObject.SetActive(false); goalPanel.gameObject.SetActive(false);
            shopButton = Button(canvas.transform, font, "Market (M)", new Vector2(1, 1), new Vector2(-394, -10), new Vector2(120, 26), () => Toggle(shop), "open:shop").gameObject;
            shop = Panel("Shop", new Vector2(1, 1), new Vector2(1, 1), new Vector2(-10, -44), new Vector2(320, 230), new Color(0, 0, 0, 0.6f));
            shop.gameObject.SetActive(false); shopButton.SetActive(false);
            Label(shop, font, "Market", 15, new Vector2(10, -8), new Vector2(300, 22), TextAnchor.UpperLeft);
            var products = GameConfig.Data.products;
            for (int i = 0; i < products.Length; i++)
            {
                var item = products[i]; float y = -36 - i * 30;
                Label(shop, font, item.name + "  ₺" + (item.priceMinor / 100.0).ToString("N2", Tr), 13, new Vector2(10, y), new Vector2(200, 26), TextAnchor.MiddleLeft);
                Button(shop, font, "Satın al", new Vector2(0, 1), new Vector2(230, y), new Vector2(80, 26), () => _ = life.Buy(item.sku), "buy:" + item.sku);
            }
            Button(canvas.transform, font, "Banka (B)", new Vector2(1, 1), new Vector2(-266, -10), new Vector2(120, 26), () => Toggle(bank), "open:bank");
            bank = Panel("Bank", new Vector2(1, 1), new Vector2(1, 1), new Vector2(-10, -44), new Vector2(320, 150), new Color(0, 0, 0, 0.6f));
            bank.gameObject.SetActive(false);
            Label(bank, font, "Banka", 15, new Vector2(10, -8), new Vector2(300, 22), TextAnchor.UpperLeft);
            bankText = Label(bank, font, "", 13, new Vector2(10, -36), new Vector2(300, 40), TextAnchor.UpperLeft);
            Button(bank, font, "₺50 yatır", new Vector2(0, 1), new Vector2(10, -80), new Vector2(145, 26), () => _ = life.Deposit(5000), "bank:deposit");
            Button(bank, font, "₺50 çek", new Vector2(0, 1), new Vector2(165, -80), new Vector2(145, 26), () => _ = life.Withdraw(5000), "bank:withdraw");
            Button(bank, font, "Hepsini yatır", new Vector2(0, 1), new Vector2(10, -112), new Vector2(145, 26), () => { var c = life.Current; if (c != null && c.balanceMinor > 0) _ = life.Deposit(System.Math.Min(c.balanceMinor, 1000000)); }, "bank:depositAll");
            Button(bank, font, "Hepsini çek", new Vector2(0, 1), new Vector2(165, -112), new Vector2(145, 26), () => { var c = life.Current; if (c != null && c.bankBalanceMinor > 0) _ = life.Withdraw(System.Math.Min(c.bankBalanceMinor, 1000000)); }, "bank:withdrawAll");
            work = new GameObject("Work", typeof(RectTransform)).transform; work.SetParent(shop, false);
            var wr = (RectTransform)work; wr.anchorMin = wr.anchorMax = wr.pivot = new Vector2(0, 1); wr.anchoredPosition = new Vector2(0, -132); wr.sizeDelta = new Vector2(320, 98);
            actionNote = Label(canvas.transform, font, "", 13, new Vector2(-10, -350), new Vector2(320, 20), TextAnchor.UpperRight, new Vector2(1, 1));
            actionNote.color = new Color(1f, 0.55f, 0.5f);
            this.font = font;

            var box = Panel("Chat", new Vector2(0, 0), new Vector2(0, 0), new Vector2(10, 10), new Vector2(360, 150), new Color(0, 0, 0, 0.45f));
            chatLog = Label(box, font, "", 12, new Vector2(8, 34), new Vector2(344, 108), TextAnchor.LowerLeft, new Vector2(0, 0));
            var field = Panel("InputBack", box, new Vector2(0, 0), new Vector2(0, 0), new Vector2(8, 6), new Vector2(344, 24), new Color(1, 1, 1, 0.9f));
            var inText = Label(field.transform, font, "", 13, new Vector2(6, 0), new Vector2(332, 24), TextAnchor.MiddleLeft, new Vector2(0, 0)); inText.color = Color.black;
            var hint = Label(field.transform, font, "Enter: yaz (yakındakiler duyar)", 12, new Vector2(6, 0), new Vector2(332, 24), TextAnchor.MiddleLeft, new Vector2(0, 0)); hint.color = new Color(0, 0, 0, 0.4f);
            // Ready phrases: the only way to talk for characters under 18 (the server enforces the age rule).
            var said = GameConfig.Data.phrases;
            for (int i = 0; i < said.Length; i++)
            {
                int index = i;
                Button(canvas.transform, font, said[i], new Vector2(0, 0), new Vector2(378, 10 + (said.Length - 1 - i) * 30), new Vector2(170, 26), () => { if (chat != null) _ = chat.SendPhrase("nearby", index); }, "say:" + i);
            }
            input = field.gameObject.AddComponent<InputField>(); input.textComponent = inText; input.placeholder = hint;
            input.onEndEdit.AddListener(text =>
            {
                TypingInChat = false;
                if (!string.IsNullOrWhiteSpace(text) && chat != null) _ = chat.SendText("nearby", text.Trim());
                input.text = "";
            });
        }

        Font font;
        void Toggle(Transform panel)
        {
            bool open = !panel.gameObject.activeSelf;
            bag.gameObject.SetActive(false); goalPanel.gameObject.SetActive(false); shop.gameObject.SetActive(false); bank.gameObject.SetActive(false); garage.gameObject.SetActive(false);   // one panel at a time
            panel.gameObject.SetActive(open);
            if (open) life?.RefreshSoon();
        }

        Button Button(Transform parent, Font f, string text, Vector2 corner, Vector2 pos, Vector2 size, UnityEngine.Events.UnityAction onClick, string key)
        {
            var img = Panel(key, parent, corner, corner, pos, size, new Color(0.2f, 0.45f, 0.75f, 0.95f));
            var b = img.gameObject.AddComponent<Button>(); b.targetGraphic = img; b.onClick.AddListener(onClick);
            Label(img.transform, f, text, 12, Vector2.zero, size, TextAnchor.MiddleCenter);
            Buttons[key] = b; return b;
        }

        static void Empty(Transform t) { for (int i = t.childCount - 1; i >= 0; i--) Destroy(t.GetChild(i).gameObject); }

        static string Refusal(string code) => code switch
        {
            "INSUFFICIENT_FUNDS" => "Paran yetmiyor.",
            "WRONG_PLACE" => "Bunun için marketin içinde olmalısın.",
            "WRONG_SHELF" => "Yanlış raf, tekrar bak.",
            "WORK_EARLY" => "Biraz daha çalış, sonra bitir.",
            "STOCK_INCOMPLETE" => "Daha dizilecek koli var.",
            "ITEM_MISSING" => "Bu ürün envanterinde yok.",
            "NEEDS_FULL" => "Buna şu an ihtiyacın yok.",
            "GOAL_OPEN" => "Görev henüz tamamlanmadı.",
            "GOAL_CLAIMED" => "Ödül zaten alındı.",
            "WALLET_LIMIT" => "Cüzdan sınırı dolu.",
            _ => "İşlem yapılamadı (" + code + ")",
        };

        // Rows are rebuilt only when the data they show changes, so a click is never lost to a rebuild.
        void DrawBag(LifeSummary l)
        {
            var stacks = l.inventory ?? new InventoryStack[0];
            var key = new StringBuilder("k");
            foreach (var s in stacks) key.Append(s.sku).Append(s.quantity).Append(';');
            if (key.ToString() == bagKey) return;
            bagKey = key.ToString(); Empty(bag);
            Label(bag, font, "Envanter", 15, new Vector2(10, -8), new Vector2(300, 22), TextAnchor.UpperLeft);
            if (stacks.Length == 0) Label(bag, font, "Çantan boş. Marketten bir şeyler alabilirsin.", 12, new Vector2(10, -36), new Vector2(300, 40), TextAnchor.UpperLeft);
            for (int i = 0; i < stacks.Length; i++)
            {
                var stack = stacks[i]; float y = -36 - i * 30;
                Label(bag, font, GameConfig.ProductName(stack.sku) + "  ×" + stack.quantity, 13, new Vector2(10, y), new Vector2(200, 26), TextAnchor.MiddleLeft);
                Button(bag, font, "Kullan", new Vector2(0, 1), new Vector2(230, y), new Vector2(80, 26), () => _ = life.Consume(stack.sku), "use:" + stack.sku);
            }
        }

        void DrawWork(LifeSummary l)
        {
            var s = l.marketShift;
            bool open = s != null && !string.IsNullOrEmpty(s.id) && s.stock != null && s.stock.Length > 0;
            var key = open ? s.id + ":" + s.placed : "none";
            if (key == workKey) return;
            workKey = key; Empty(work);
            foreach (var old in new System.Collections.Generic.List<string>(Buttons.Keys)) if (old.StartsWith("work:")) Buttons.Remove(old);
            if (!open)
            {
                Label(work, font, "Çalış: kolileri doğru rafa diz.", 12, new Vector2(10, -4), new Vector2(300, 20), TextAnchor.UpperLeft);
                Button(work, font, "Vardiyaya başla", new Vector2(0, 1), new Vector2(10, -28), new Vector2(300, 28), () => _ = life.StartShelving(), "work:start");
            }
            else if (s.placed < s.stock.Length)
            {
                var sku = s.stock[s.placed];
                Label(work, font, "Koli " + (s.placed + 1) + "/" + s.stock.Length + ": " + GameConfig.ProductName(sku) + " hangi rafa?", 12, new Vector2(10, -4), new Vector2(300, 20), TextAnchor.UpperLeft);
                var shelves = GameConfig.Data.shelves;
                for (int i = 0; i < shelves.Length; i++)
                {
                    var shelf = shelves[i];
                    Button(work, font, shelf.name, new Vector2(0, 1), new Vector2(10 + i * 102, -28), new Vector2(98, 28), () => _ = life.PlaceStock(s.id, sku, shelf.id), "work:" + shelf.id);
                }
            }
            else
            {
                Label(work, font, "Bütün koliler yerinde.", 12, new Vector2(10, -4), new Vector2(300, 20), TextAnchor.UpperLeft);
                Button(work, font, "Vardiyayı bitir ve ücreti al", new Vector2(0, 1), new Vector2(10, -28), new Vector2(300, 28), () => _ = life.FinishWork(s.id), "work:finish");
            }
        }

        void DrawGoals(GoalState g)
        {
            var key = new StringBuilder("k");
            foreach (var goal in g.goals) key.Append(goal.id).Append(goal.period).Append(goal.progress).Append(goal.claimed).Append(';');
            if (key.ToString() == goalKey) return;
            goalKey = key.ToString(); Empty(goalPanel);
            Label(goalPanel, font, "Görevler", 15, new Vector2(10, -8), new Vector2(300, 22), TextAnchor.UpperLeft);
            for (int i = 0; i < g.goals.Length; i++)
            {
                var goal = g.goals[i]; float y = -36 - i * 43;
                Label(goalPanel, font, goal.title, 12, new Vector2(10, y), new Vector2(214, 22), TextAnchor.UpperLeft);
                var sub = Label(goalPanel, font, (goal.period == "day" ? "Bugün" : "Bu hafta") + " · " + goal.progress + "/" + goal.target + " · ₺" + (goal.rewardMinor / 100.0).ToString("N0", Tr),
                    11, new Vector2(10, y - 22), new Vector2(214, 18), TextAnchor.UpperLeft);
                sub.color = new Color(1, 1, 1, 0.65f);
                if (goal.claimed) Label(goalPanel, font, "Alındı", 12, new Vector2(230, y - 6), new Vector2(80, 26), TextAnchor.MiddleCenter);
                else if (goal.progress >= goal.target) Button(goalPanel, font, "Ödülü al", new Vector2(0, 1), new Vector2(230, y - 6), new Vector2(80, 26), () => _ = life.ClaimGoal(goal.id), "claim:" + goal.id);
            }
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
            if (!TypingInChat && UnityEngine.InputSystem.Keyboard.current is { } keys)
            {
                if (keys.iKey.wasPressedThisFrame) Toggle(bag);
                if (keys.gKey.wasPressedThisFrame) Toggle(goalPanel);
                if (keys.bKey.wasPressedThisFrame) Toggle(bank);
                if (keys.mKey.wasPressedThisFrame && ShopAvailable) Toggle(shop);
            }
            UpdateInteractions();
            bool market = inMarket != null && inMarket();
            if (shopButton.activeSelf != market) { shopButton.SetActive(market); if (!market) shop.gameObject.SetActive(false); }
            if (l != null) bankText.text = "Cüzdan: ₺" + (l.balanceMinor / 100.0).ToString("N2", Tr) + "\nBankada: ₺" + (l.bankBalanceMinor / 100.0).ToString("N2", Tr);
            if (l != null) { DrawBag(l); DrawWork(l); }
            if (life?.Goals != null) DrawGoals(life.Goals);
            if (life?.ActionError != shownError) { shownError = life?.ActionError; errorUntil = Time.realtimeSinceStartup + 4f; }
            actionNote.text = shownError != null && Time.realtimeSinceStartup < errorUntil ? Refusal(shownError) : "";
            if (Time.unscaledTime < interactionNoteUntil) actionNote.text = interactionNote;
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
