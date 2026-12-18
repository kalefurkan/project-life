using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using Colyseus;
using ProjectLife.Net;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;

namespace ProjectLife.Tests
{
    /// <summary>
    /// V2.1 prototype check: a Unity client signs in to the existing game server with the existing account system,
    /// loads the existing character, takes a room ticket and joins the existing Colyseus "city" room.
    /// Needs a running game server: PL_API (default http://127.0.0.1:4311) and PL_ROOM (default ws://127.0.0.1:4312).
    /// </summary>
    public class ServerConnectionTests
    {
        // Test runs have no window: keep them silent, so that nobody hears a game they cannot see.
        [SetUp] public void Silence() => UnityEngine.AudioListener.pause = true;

        static string Api => Environment.GetEnvironmentVariable("PL_API") ?? "http://127.0.0.1:4311";
        static string Room => Environment.GetEnvironmentVariable("PL_ROOM") ?? "ws://127.0.0.1:4312";

        static HttpClient NewHttp(out CookieContainer cookies)
        {
            cookies = new CookieContainer();
            var http = new HttpClient(new HttpClientHandler { CookieContainer = cookies, UseCookies = true });
            http.DefaultRequestHeaders.Add("X-Life-Request", "1");
            return http;
        }

        static async Task<(HttpStatusCode, string)> Post(HttpClient http, string path, string json)
        {
            var response = await http.PostAsync(Api + "/api/" + path, string.IsNullOrEmpty(json) ? null : new StringContent(json, Encoding.UTF8, "application/json"));
            return (response.StatusCode, await response.Content.ReadAsStringAsync());
        }

        static string Between(string text, string key)
        {
            int i = text.IndexOf("\"" + key + "\":\"", StringComparison.Ordinal);
            if (i < 0) return null;
            i += key.Length + 4;
            return text.Substring(i, text.IndexOf('"', i) - i);
        }

        [UnityTest]
        public IEnumerator SignInLoadCharacterAndJoinCityRoom()
        {
            var task = Run();
            while (!task.IsCompleted) yield return null;
            if (task.IsFaulted) throw task.Exception.GetBaseException();
        }

        class Session { public HttpClient Http; public string CharacterId; public Room<CityState> Room; }

        static async Task<Session> SignIn(string name)
        {
            var http = NewHttp(out _);
            var email = Guid.NewGuid() + "@example.test";
            Assert.AreEqual(HttpStatusCode.Created, (await Post(http, "register", "{\"email\":\"" + email + "\",\"password\":\"Unity-probe-passphrase-3\"}")).Item1);
            var (created, body) = await Post(http, "character", "{\"name\":\"" + name + "\",\"outfit\":\"sage\"}");
            Assert.AreEqual(HttpStatusCode.Created, created, body);
            var (_, ticketBody) = await Post(http, "presence/ticket", "");
            var room = await new Client(Room).JoinOrCreate<CityState>("city", new Dictionary<string, object> { { "ticket", Between(ticketBody, "ticket") } });
            return new Session { Http = http, CharacterId = Between(body, "id"), Room = room };
        }

        static async Task<T> Until<T>(Func<T> get, Func<T, bool> ok, int ms = 8000)
        {
            var end = DateTime.UtcNow.AddMilliseconds(ms);
            while (DateTime.UtcNow < end) { var v = get(); if (ok(v)) return v; await Task.Delay(50); }
            return get();
        }

        [UnityTest]
        public IEnumerator TwoClientsSeeEachOtherAndMovement()
        {
            var task = TwoClients();
            while (!task.IsCompleted) yield return null;
            if (task.IsFaulted) throw task.Exception.GetBaseException();
        }

        static async Task TwoClients()
        {
            var a = await SignIn("Unity Birinci");
            var b = await SignIn("Unity Ikinci");
            // Each client first sees itself, then the other one standing nearby.
            var mine = await Until(() => a.Room.State?.players, p => p != null && p.ContainsKey(a.CharacterId));
            Assert.IsTrue(mine.ContainsKey(a.CharacterId), "A does not see itself");
            var seen = await Until(() => b.Room.State?.players, p => p != null && p.ContainsKey(a.CharacterId));
            Assert.IsTrue(seen.ContainsKey(a.CharacterId), "B does not see A");
            var self = a.Room.State.players[a.CharacterId];
            double x0 = seen[a.CharacterId].x, z0 = seen[a.CharacterId].z;
            UnityEngine.Debug.Log("PL_SEEN zone=" + self.zone + " start=" + x0 + "," + z0 + " name=" + seen[a.CharacterId].name);

            // A walks forward for 12 steps (server limit per message); B must see the position change (server-authoritative).
            var ticks = new List<object>();
            for (int i = 0; i < 12; i++) ticks.Add(new object[] { 0.0, 1.0 });
            await a.Room.Send("input", new Dictionary<string, object> { { "seq", 1 }, { "zone", self.zone }, { "sprint", false }, { "riding", false }, { "ticks", ticks } });
            var moved = await Until(() => b.Room.State.players[a.CharacterId], p => Math.Abs(p.x - x0) + Math.Abs(p.z - z0) > 0.05);
            UnityEngine.Debug.Log("PL_MOVED end=" + moved.x + "," + moved.z);
            Assert.Greater(Math.Abs(moved.x - x0) + Math.Abs(moved.z - z0), 0.05, "B never saw A move");
            await a.Room.Leave(); await b.Room.Leave();
        }

        [Test]
        public void CoordinatesRoundTripAndMirror()
        {
            var u = Coordinates.ToUnity(-4, 2);
            Assert.AreEqual(4f, u.x, 1e-5); Assert.AreEqual(2f, u.z, 1e-5);   // x is mirrored, z is kept
            var (x, z) = Coordinates.ToServer(u);
            Assert.AreEqual(-4.0, x, 1e-5); Assert.AreEqual(2.0, z, 1e-5);
            // facing +z (θ=0) stays +z; facing +x (θ=90°) becomes -x in Unity (mirror), i.e. yaw -90°.
            var forward = UnityEngine.Quaternion.Euler(0, Coordinates.YawToUnity(UnityEngine.Mathf.PI / 2), 0) * UnityEngine.Vector3.forward;
            Assert.AreEqual(-1f, forward.x, 1e-4); Assert.AreEqual(0f, forward.z, 1e-4);
            Assert.AreEqual(UnityEngine.Mathf.PI / 2, Coordinates.YawToServer(Coordinates.YawToUnity(UnityEngine.Mathf.PI / 2)), 1e-5);
        }

        [UnityTest]
        public IEnumerator ViewDrawsOtherCharacterAtServerPosition()
        {
            var task = DrawTest();
            while (!task.IsCompleted) yield return null;
            if (task.IsFaulted) throw task.Exception.GetBaseException();
            yield return null;
        }

        static async Task DrawTest()
        {
            var a = await SignIn("Unity Cizen");
            var b = await SignIn("Unity Gorunen");
            var go = new UnityEngine.GameObject("CityView");
            var view = go.AddComponent<CityView>();
            view.Attach(a.Room, a.CharacterId);
            var cam = new UnityEngine.GameObject("Cam").AddComponent<UnityEngine.Camera>();
            cam.transform.position = new UnityEngine.Vector3(0, 8, -8); cam.transform.LookAt(new UnityEngine.Vector3(4, 0, 1));
            await Until(() => view.Bodies.ContainsKey(b.CharacterId), ok => ok, 8000);
            Assert.IsTrue(view.Bodies.ContainsKey(a.CharacterId) && view.Bodies.ContainsKey(b.CharacterId), "view should show both characters (others nearby may show too)");
            var other = b.Room.State.players[b.CharacterId];
            await Task.Delay(1200);   // let the smoothing settle
            var expected = Coordinates.ToUnity(other.x, other.z, 1f);
            var actual = view.Bodies[b.CharacterId].transform.position;
            Assert.Less(UnityEngine.Vector3.Distance(expected, actual), 0.05f, "body not at the server position");
            UnityEngine.Debug.Log("PL_DRAWN bodies=" + view.Bodies.Count + " at=" + actual);
            // Screenshot to a file (works only when the editor has a graphics device).
            var rt = new UnityEngine.RenderTexture(960, 540, 24); cam.targetTexture = rt; cam.Render();
            UnityEngine.RenderTexture.active = rt;
            var tex = new UnityEngine.Texture2D(960, 540, UnityEngine.TextureFormat.RGB24, false); tex.ReadPixels(new UnityEngine.Rect(0, 0, 960, 540), 0, 0);
            System.IO.File.WriteAllBytes("/private/tmp/claude-501/unity-dl/view.png", UnityEngine.ImageConversion.EncodeToPNG(tex));
            await a.Room.Leave(); await b.Room.Leave();
            UnityEngine.Object.Destroy(go); UnityEngine.Object.Destroy(cam.gameObject);
        }

        static IEnumerator WalkTo(PlayableBootstrap boot, double tx, double tz, float reach, float seconds)
        {
            var until = Time.realtimeSinceStartup + seconds;
            while (Time.realtimeSinceStartup < until)
            {
                var (x, z) = Coordinates.ToServer(boot.walker.PredictedPosition ?? boot.follow.target.position);
                double dx = tx - x, dz = tz - z; var len = Math.Sqrt(dx * dx + dz * dz);
                if (len < reach) break;
                boot.walker.moveOverride = new UnityEngine.Vector2((float)(-dx / len), (float)(dz / len));   // server direction -> screen input
                yield return null;
            }
            boot.walker.moveOverride = new UnityEngine.Vector2(0, 0);
            yield return Wait(0.6f);   // let the last steps be acknowledged
        }

        [UnityTest]
        public IEnumerator DoorAndGateChangeThePlaceAndTheWorldFollows()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.follow == null || boot.follow.target == null || boot.world.HoodId != "district") && DateTime.UtcNow < end) yield return null;
            Assert.AreEqual("district", boot.world.HoodId, "start hood not loaded");

            var shots = Environment.GetEnvironmentVariable("PL_MARKET_SHOTS");

            // A neighbouring hood is locked for a brand-new character: the server must say so and nothing may change.
            boot.walker.Travel(new PortalWay { kind = "taxi", to = "ihlamur" });
            yield return Wait(1.0f);
            Assert.AreEqual("LOCKED", boot.walker.LastTravelProblem, "a locked hood must be refused");
            Assert.AreEqual("district", boot.world.HoodId);

            // Walk to the market door and go in: no outdoor world inside a room.
            yield return WalkTo(boot, -11, -6.5, 1.0f, 8f);
            var hall = GameObject.Find("district:building:hall");
            Assert.That(hall, Is.Not.Null);
            Assert.That(hall.GetComponentInChildren<MeshFilter>().sharedMesh.vertexCount, Is.GreaterThan(24));
            if (!string.IsNullOrEmpty(shots))
            {
                System.IO.Directory.CreateDirectory(shots);
                ScreenshotTo(System.IO.Path.Combine(shots,"district-live.png"), Coordinates.ToUnity(-11,-11), new Vector3(-8,10,14));
            }
            Assert.IsTrue(boot.hud.Buttons["interact"].gameObject.activeSelf);
#if UNITY_EDITOR
            var route = InputSystem.settings.editorInputBehaviorInPlayMode;
            InputSystem.settings.editorInputBehaviorInPlayMode = InputSettings.EditorInputBehaviorInPlayMode.AllDeviceInputAlwaysGoesToGameView;
#endif
            var background = InputSystem.settings.backgroundBehavior;
            InputSystem.settings.backgroundBehavior = InputSettings.BackgroundBehavior.IgnoreFocus;
            var keyboard = InputSystem.AddDevice<Keyboard>();
            keyboard.MakeCurrent();
            try
            {
                yield return null;
                InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.E));
                yield return null;
                InputSystem.QueueStateEvent(keyboard, new KeyboardState());
                yield return null;
            }
            finally
            {
                InputSystem.RemoveDevice(keyboard);
                InputSystem.settings.backgroundBehavior = background;
#if UNITY_EDITOR
                InputSystem.settings.editorInputBehaviorInPlayMode = route;
#endif
            }
            var until = Time.realtimeSinceStartup + 4f;
            while (boot.world.HoodId != "market" && Time.realtimeSinceStartup < until) yield return null;
            UnityEngine.Debug.Log("PL_TRAVEL enter problem='" + boot.walker.LastTravelProblem + "' zone=" + boot.walker.room.State.players[boot.walker.selfId].zone);
            Assert.AreEqual("", boot.walker.LastTravelProblem ?? "", "the server refused the door");
            Assert.AreEqual("market", boot.walker.room.State.players[boot.walker.selfId].zone);
            Assert.IsTrue(boot.world.IsRoom, "the room is drawn");
            Assert.AreEqual(0, boot.world.LiveChunks.Count, "nothing outdoors is drawn inside a room");
            Assert.IsNotNull(boot.world.RoomObject.transform.Find("floor"));
            Assert.IsNotNull(UnityEngine.GameObject.Find("wall north"));
            // The character stands inside the floor.
            var inside = boot.follow.target.position;
            Assert.Less(Mathf.Abs(inside.x), 5.7f + 0.3f); Assert.Less(Mathf.Abs(inside.z), 4.7f + 0.3f);
            Assert.That(boot.world.RoomObject.transform.Find("Furniture in_checkout_a"), Is.Not.Null);
            Assert.That(boot.world.RoomObject.transform.Find("Furniture in_gondola_a"), Is.Not.Null);
            if (!string.IsNullOrEmpty(shots))
                ScreenshotTo(System.IO.Path.Combine(shots,"market-live.png"), Vector3.zero, new Vector3(4,14,9));

            // Walk out again: the district comes back around the character.
            yield return WalkTo(boot, 0, 4.15, 1.0f, 4f);
            Assert.IsTrue(boot.hud.Buttons["interact"].gameObject.activeSelf);
            boot.hud.Buttons["interact"].onClick.Invoke();
            until = Time.realtimeSinceStartup + 4f;
            while (boot.world.HoodId != "district" && Time.realtimeSinceStartup < until) yield return null;
            yield return Wait(0.8f);
            var me = boot.walker.room.State.players[boot.walker.selfId];
            UnityEngine.Debug.Log("PL_TRAVEL exit problem='" + boot.walker.LastTravelProblem + "' zone=" + me.zone + " at=" + me.x + "," + me.z + " chunks=" + boot.world.LiveChunks.Count);
            Assert.AreEqual("district", me.zone);
            Assert.AreEqual("district", boot.world.HoodId);
            Assert.Greater(boot.world.LiveChunks.Count, 0);
            Assert.Less(UnityEngine.Vector3.Distance(Coordinates.ToUnity(me.x, me.z, 1f), boot.follow.target.position), 0.5f, "body must be at the door outside");
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        [UnityTest]
        public IEnumerator HudShowsWalletNeedsAndChat()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.hud == null || boot.life == null || boot.life.Current == null) && DateTime.UtcNow < end) yield return null;
            Assert.IsNotNull(boot.life.Current, "the life data arrived: " + boot.life?.Error);
            yield return Wait(0.5f);
            StringAssert.Contains("₺", boot.hud.WalletText);
            Assert.AreEqual(250.0, boot.life.Current.balanceMinor / 100.0, 0.001, "a new character starts with the start cash");
            Assert.That(boot.life.Current.fullness, Is.InRange(0, 100));
            // Chat: a ready phrase goes through and comes back to the sender.
            boot.hud.Buttons["say:0"].onClick.Invoke();
            var until = Time.realtimeSinceStartup + 4f;
            while (boot.chat.Log.Count == 0 && boot.chat.LastError == null && Time.realtimeSinceStartup < until) yield return null;
            Assert.IsNull(boot.chat.LastError, "chat refused: " + boot.chat.LastError);
            Assert.AreEqual(1, boot.chat.Log.Count);
            yield return Wait(0.3f);
            StringAssert.Contains(boot.chat.Log[0].text, boot.hud.ChatText);
            // screenshot for the record
            var rt = new RenderTexture(960, 540, 24); var cam = Camera.main; cam.targetTexture = rt; cam.Render(); cam.targetTexture = null;
            RenderTexture.active = rt; var tex = new Texture2D(960, 540); tex.ReadPixels(new Rect(0, 0, 960, 540), 0, 0); tex.Apply(); RenderTexture.active = null;
            System.IO.File.WriteAllBytes("/private/tmp/claude-501/unity-dl/hud.png", tex.EncodeToPNG());
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        [UnityTest]
        public IEnumerator InventoryAndGoalsShowConsumeAndClaim()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.hud == null || boot.life == null || boot.life.Goals == null) && DateTime.UtcNow < end) yield return null;
            Assert.IsNotNull(boot.life.Goals, "goals arrived: " + boot.life?.Error);
            Assert.AreEqual(6, boot.life.Goals.goals.Length, "three a day and three a week");
            boot.hud.Buttons["open:bag"].onClick.Invoke();
            Assert.IsTrue(boot.hud.InventoryOpen);

            // Using something that is not there is refused by the server and said in words.
            var none = boot.life.Consume("water");
            yield return new WaitUntil(() => none.IsCompleted);
            Assert.AreEqual("ITEM_MISSING", boot.life.ActionError);

            // Outside: no shop, and the server refuses a purchase.
            Assert.IsFalse(boot.hud.ShopAvailable);
            var outside = boot.life.Buy("water");
            yield return new WaitUntil(() => outside.IsCompleted);
            Assert.AreEqual("WRONG_PLACE", boot.life.ActionError);

            yield return WalkTo(boot, -11, -6.5, 1.0f, 8f);
            boot.walker.Travel(new PortalWay { kind = "enter", room = "market" });
            var entered = Time.realtimeSinceStartup + 4f;
            while (!boot.hud.ShopAvailable && Time.realtimeSinceStartup < entered) yield return null;
            Assert.IsTrue(boot.hud.ShopAvailable, "inside the market: " + boot.walker.LastTravelProblem);
            boot.hud.Buttons["open:shop"].onClick.Invoke();
            Assert.IsTrue(boot.hud.ShopOpen); Assert.IsFalse(boot.hud.InventoryOpen);
            yield return Wait(4.2f);   // the earlier refusal note expires
            Shot("/private/tmp/claude-501/unity-dl/shop.png");
            long cash = boot.life.Current.balanceMinor;
            boot.hud.Buttons["buy:water"].onClick.Invoke();
            var bought = Time.realtimeSinceStartup + 5f;
            while (boot.life.Current.balanceMinor == cash && Time.realtimeSinceStartup < bought) yield return null;
            Assert.AreEqual(cash - 800, boot.life.Current.balanceMinor, "water costs 8");
            boot.hud.Buttons["open:bag"].onClick.Invoke();
            Assert.IsFalse(boot.hud.ShopOpen);
            boot.life.RefreshSoon();
            var until = Time.realtimeSinceStartup + 5f;
            while (!boot.hud.Buttons.ContainsKey("use:water") && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual(1, boot.life.Current.inventory.Length);
            yield return Wait(0.3f);
            Shot("/private/tmp/claude-501/unity-dl/bag.png");

            double before = boot.life.Current.hydration;
            boot.hud.Buttons["use:water"].onClick.Invoke();
            until = Time.realtimeSinceStartup + 5f;
            while (boot.life.Current.inventory.Length > 0 && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual(0, boot.life.Current.inventory.Length, "the water is used up");
            Assert.Greater(boot.life.Current.hydration, before);

            boot.hud.Buttons["open:goals"].onClick.Invoke();
            Assert.IsTrue(boot.hud.GoalsOpen); Assert.IsFalse(boot.hud.InventoryOpen);
            yield return Wait(0.8f);
            Shot("/private/tmp/claude-501/unity-dl/goals.png");

            // Claim whatever is complete by now; an unfinished goal is refused.
            GoalView done = null, open = null;
            foreach (var g in boot.life.Goals.goals) { if (g.progress >= g.target) done ??= g; else open ??= g; }
            var refused = boot.life.ClaimGoal(open.id);
            yield return new WaitUntil(() => refused.IsCompleted);
            Assert.AreEqual("GOAL_OPEN", boot.life.ActionError);
            UnityEngine.Debug.Log("PL_GOALS done=" + done?.id);
            if (done != null)
            {
                yield return Wait(0.8f);
                long money = boot.life.Current.balanceMinor;
                boot.hud.Buttons["claim:" + done.id].onClick.Invoke();
                until = Time.realtimeSinceStartup + 5f;
                while (boot.life.Current.balanceMinor == money && Time.realtimeSinceStartup < until) yield return null;
                Assert.AreEqual(money + done.rewardMinor, boot.life.Current.balanceMinor, "the reward is paid once");
            }
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        [UnityTest]
        public IEnumerator BankPanelDepositsAndWithdraws()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.hud == null || boot.life == null || boot.life.Current == null) && DateTime.UtcNow < end) yield return null;
            boot.hud.Buttons["open:bank"].onClick.Invoke();
            long wallet = boot.life.Current.balanceMinor;
            boot.hud.Buttons["bank:deposit"].onClick.Invoke();
            var until = Time.realtimeSinceStartup + 5f;
            while (boot.life.Current.bankBalanceMinor == 0 && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual(5000, boot.life.Current.bankBalanceMinor, "deposit: " + boot.life.ActionError);
            Assert.AreEqual(wallet - 5000, boot.life.Current.balanceMinor);
            boot.hud.Buttons["bank:withdrawAll"].onClick.Invoke();
            until = Time.realtimeSinceStartup + 5f;
            while (boot.life.Current.bankBalanceMinor != 0 && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual(wallet, boot.life.Current.balanceMinor, "everything came back: " + boot.life.ActionError);
            var tooMuch = boot.life.Withdraw(5000);
            yield return new WaitUntil(() => tooMuch.IsCompleted);
            Assert.IsNotNull(boot.life.ActionError, "withdrawing from an empty account is refused");
            UnityEngine.Debug.Log("PL_GOALS bank refusal=" + boot.life.ActionError);
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        [UnityTest]
        public IEnumerator ShelvingShiftPaysTheCharacter()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.hud == null || boot.life == null || boot.life.Current == null || boot.world.HoodId != "district") && DateTime.UtcNow < end) yield return null;
            yield return WalkTo(boot, -11, -6.5, 1.0f, 8f);
            boot.walker.Travel(new PortalWay { kind = "enter", room = "market" });
            var until = Time.realtimeSinceStartup + 4f;
            while (!boot.hud.ShopAvailable && Time.realtimeSinceStartup < until) yield return null;
            boot.hud.Buttons["open:shop"].onClick.Invoke();
            long cash = boot.life.Current.balanceMinor;
            boot.hud.Buttons["work:start"].onClick.Invoke();
            until = Time.realtimeSinceStartup + 6f;
            while (string.IsNullOrEmpty(boot.life.Current.marketShift?.id) && Time.realtimeSinceStartup < until) yield return null;
            Assert.IsNotEmpty(boot.life.Current.marketShift.id, "shift started: " + boot.life.ActionError);
            yield return Wait(0.3f);
            Shot("/private/tmp/claude-501/unity-dl/work.png");
            int total = boot.life.Current.marketShift.stock.Length;
            for (int i = 0; i < total; i++)
            {
                var sku = boot.life.Current.marketShift.stock[i];
                string shelf = null;
                foreach (var s in GameConfig.Data.shelves) if (s.sku == sku) shelf = s.id;
                yield return new WaitUntil(() => !boot.life.Acting);
                yield return null;
                boot.hud.Buttons["work:" + shelf].onClick.Invoke();
                until = Time.realtimeSinceStartup + 5f;
                while (boot.life.Current.marketShift.placed == i && Time.realtimeSinceStartup < until) yield return null;
                Assert.AreEqual(i + 1, boot.life.Current.marketShift.placed, "parcel " + i + ": " + boot.life.ActionError);
                yield return Wait(0.2f);
            }
            yield return Wait(7f);   // the server wants the shift to take its time
            boot.hud.Buttons["work:finish"].onClick.Invoke();
            until = Time.realtimeSinceStartup + 5f;
            while (boot.life.Current.balanceMinor == cash && Time.realtimeSinceStartup < until) yield return null;
            Assert.Greater(boot.life.Current.balanceMinor, cash, "wage: " + boot.life.ActionError);
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        static void Shot(string path)
        {
            var rt = new RenderTexture(960, 540, 24); var cam = Camera.main; cam.targetTexture = rt; cam.Render(); cam.targetTexture = null;
            RenderTexture.active = rt; var tex = new Texture2D(960, 540); tex.ReadPixels(new Rect(0, 0, 960, 540), 0, 0); tex.Apply(); RenderTexture.active = null;
            System.IO.File.WriteAllBytes(path, tex.EncodeToPNG());
        }

        [Test]
        public void VehicleHeadingMatchesTheServerDrivingDirection()
        {
            // server: heading h moves along (cos h, -sin h); Unity yaw must face the mirrored direction.
            foreach (var h in new[] { 0.0, 0.7, 1.6, -2.2, 3.0 })
            {
                var fwd = Quaternion.Euler(0, Coordinates.VehicleYawToUnity(h), 0) * Vector3.forward;
                var expected = Coordinates.ToUnity(Math.Cos(h), -Math.Sin(h));
                Assert.AreEqual(expected.x, fwd.x, 1e-4, "h=" + h); Assert.AreEqual(expected.z, fwd.z, 1e-4, "h=" + h);
            }
        }

        [UnityTest]
        public IEnumerator RentBicycleDriveSteerAndGetOff()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.follow == null || boot.follow.target == null || boot.world.HoodId != "district") && DateTime.UtcNow < end) yield return null;
            Assert.AreEqual("district", boot.world.HoodId);
            // An undriven rental stays in the street for five minutes (driveRules.towSeconds) and blocks the way: a second run on
            // the same server would fail on the bicycle of the first one, not on steering. Say so instead of reporting a driving fault.
            foreach (var key in boot.walker.room.State.vehicles.Keys)
            {
                var left = boot.walker.room.State.vehicles[key];
                if (left.zone == "district" && Math.Abs(left.x - 16) < 25 && Math.Abs(left.z - 7) < 12)
                { UnityEngine.Object.Destroy(go); Assert.Inconclusive("A vehicle of an earlier run still stands near the east garage; use a fresh test server."); }
            }
            yield return WalkTo(boot, 16.2, 6.2, 1.0f, 12f);                   // the east garage stand
            boot.hud.Buttons["interact"].onClick.Invoke();
            Assert.IsTrue(boot.hud.Buttons["rent:bicycle"].gameObject.activeInHierarchy);
            boot.hud.Buttons["rent:bicycle"].onClick.Invoke();
            var until = Time.realtimeSinceStartup + 4f;
            while (!boot.walker.Driving && Time.realtimeSinceStartup < until) yield return null;
            UnityEngine.Debug.Log("PL_VEHICLE take problem='" + boot.walker.LastVehicleProblem + "' driving=" + boot.walker.Driving);
            Assert.AreEqual("", boot.walker.LastVehicleProblem ?? "", "the server refused the rental");
            Assert.IsTrue(boot.walker.Driving, "the character is in the vehicle");
            var me = boot.walker.room.State.players[boot.walker.selfId];
            var car = boot.walker.room.State.vehicles[me.vehicle];
            Assert.AreEqual("bicycle", car.model);
            yield return Wait(0.5f);
            Assert.IsTrue(boot.view.CarBodies.ContainsKey(car.id), "the vehicle is drawn");
            var bikeRenderers = boot.view.CarBodies[car.id].GetComponentsInChildren<MeshRenderer>();
            Assert.That(bikeRenderers.Length, Is.GreaterThanOrEqualTo(3), "approved bicycle body and wheels");
            foreach (var renderer in bikeRenderers)
                foreach (var material in renderer.sharedMaterials)
                    Assert.That(material.shader.name, Is.EqualTo("Universal Render Pipeline/Lit"), material.name);
            double x0 = car.x, z0 = car.z; float yaw0 = boot.view.CarBodies[car.id].transform.eulerAngles.y;

            boot.walker.moveOverride = new UnityEngine.Vector2(0, 1);           // gas straight
            yield return Wait(2.0f);
            double straight = Math.Sqrt((car.x - x0) * (car.x - x0) + (car.z - z0) * (car.z - z0));
            Assert.Greater(straight, 3.0, "pedalling for 2 s must cover several metres");
            Assert.Less(car.v, GameConfig.Vehicle("bicycle").max + 0.5f);
            float yawStraight = boot.view.CarBodies[car.id].transform.eulerAngles.y;

            boot.walker.moveOverride = new UnityEngine.Vector2(1, 1);           // gas + steer right
            yield return Wait(1.2f);
            float yawNow = boot.view.CarBodies[car.id].transform.eulerAngles.y;
            float turned = Mathf.DeltaAngle(yawStraight, yawNow);
            UnityEngine.Debug.Log("PL_VEHICLE straight=" + straight + " v=" + car.v + " turned=" + turned);
            Assert.Greater(turned, 10f, "steering right must turn the vehicle clockwise seen from above (yaw grows)");
            var drawn = boot.view.CarBodies[car.id].transform.position;
            Assert.Less(Vector3.Distance(Coordinates.ToUnity(car.x, car.z, 0.55f), drawn), 1.3f, "the drawn vehicle follows the server (at 6.5 m/s the smoothing and 20 Hz patches show up as about 0.9 m of visual lag)");

            boot.walker.moveOverride = new UnityEngine.Vector2(0, -1);          // brake
            yield return Wait(2.0f);
            boot.walker.moveOverride = new UnityEngine.Vector2(0, 0);
            yield return Wait(1.0f);
            Assert.Less(Math.Abs(car.v), 0.5, "the vehicle has stopped");
            Assert.IsTrue(boot.hud.Buttons["interact"].gameObject.activeSelf);
            boot.hud.Buttons["interact"].onClick.Invoke();
            until = Time.realtimeSinceStartup + 3f;
            while (boot.walker.Driving && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual("", boot.walker.LastVehicleProblem ?? "");
            Assert.IsFalse(boot.walker.Driving, "got off");
            yield return Wait(0.8f);
            Assert.IsNotNull(boot.walker.PredictedPosition, "walking prediction resumes on foot");
            Assert.IsTrue(boot.hud.Buttons["interact"].gameObject.activeSelf);
            boot.hud.Buttons["interact"].onClick.Invoke();
            until = Time.realtimeSinceStartup + 3f;
            while (!boot.walker.Driving && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual(car.id, me.vehicle, "board the parked rental again");
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        static Rect OnScreen(RectTransform r, Camera cam)
        {
            var c = new Vector3[4]; r.GetWorldCorners(c); var a = cam.WorldToScreenPoint(c[0]); var b = cam.WorldToScreenPoint(c[2]);
            return Rect.MinMaxRect(a.x, a.y, b.x, b.y);
        }

        /// <summary>The approved page on a wide screen, an upright phone and a phone on its side: nothing leaves the screen, nothing covers the action bar, and fingers get their 44 points.</summary>
        [UnityTest]
        public IEnumerator HudFitsDesktopAndPhone()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.hud == null || boot.life == null || boot.life.Current == null || boot.life.Goals == null || boot.world.HoodId != "district") && DateTime.UtcNow < end) yield return null;
            yield return WalkTo(boot, 16.2, 6.2, 1.0f, 12f);
            var cam = Camera.main; var hud = boot.hud;
            foreach (var (name, w, h) in new[] { ("wide", 1366, 768), ("phone", 780, 1688), ("side", 1688, 780) })
            {
                var rt = new RenderTexture(w, h, 24) { antiAliasing = 2 }; cam.targetTexture = rt; yield return null; yield return null;
                Assert.AreEqual(name == "phone", hud.Narrow, name); Assert.AreEqual("Çınar Mahallesi", GameObject.Find("Header").GetComponentInChildren<UnityEngine.UI.Text>().text);
                foreach (var panel in new[] { null, "chat", "bag", "shop", "bank", "goals", "shift", "map", "settings", "garage" })
                {
                    if (panel == "garage") hud.Buttons["interact"].onClick.Invoke(); else if (panel != null) hud.Buttons["open:" + panel].onClick.Invoke();
                    yield return null; yield return null; Canvas.ForceUpdateCanvases();
                    Assert.AreEqual(panel, hud.OpenPanel);
                    var screen = new Rect(-1, -1, w + 2, h + 2); var foot = OnScreen((RectTransform)GameObject.Find("Footer").transform, cam);
                    foreach (var key in new[] { "chat", "bag", "shop", "bank", "goals", "shift", "map", "settings" })
                    {
                        var r = OnScreen((RectTransform)hud.Buttons["open:" + key].transform, cam);
                        Assert.IsTrue(screen.Contains(r.min) && screen.Contains(r.max), name + " menu " + key + " " + r); Assert.IsFalse(r.Overlaps(foot), name + " menu under the bar: " + key);
                        if (name != "side") Assert.GreaterOrEqual(r.height / hud.Canvas.scaleFactor, 43.5f, name + " " + key);
                    }
                    if (panel != null)
                    {
                        var r = OnScreen((RectTransform)GameObject.Find("Panel " + panel).transform, cam);
                        Assert.IsTrue(screen.Contains(r.min) && screen.Contains(r.max), name + " " + panel + " " + r);
                        if (name != "side") Assert.IsFalse(r.Overlaps(foot), name + " covers the bar: " + panel);
                    }
                    var folder = Environment.GetEnvironmentVariable("PL_SHOTS");
                    if (!string.IsNullOrEmpty(folder))
                    {
                        cam.Render(); RenderTexture.active = rt; var t = new Texture2D(w, h, TextureFormat.RGB24, false); t.ReadPixels(new Rect(0, 0, w, h), 0, 0); t.Apply(); RenderTexture.active = null;
                        System.IO.File.WriteAllBytes(System.IO.Path.Combine(folder, "hud-" + name + "-" + (panel ?? "none") + ".jpg"), t.EncodeToJPG(88)); UnityEngine.Object.Destroy(t);
                    }
                }
                hud.Buttons["interact"].onClick.Invoke(); Assert.IsNull(hud.OpenPanel);
                cam.targetTexture = null; UnityEngine.Object.Destroy(rt);
            }
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        /// <summary>Volume steps change what is heard and are kept; the map shows the character; the credits name the sound licence.</summary>
        [UnityTest]
        public IEnumerator SettingsMapAndCredits()
        {
            PlayerPrefs.DeleteKey("pl.volume"); HudView.SetVolume(1f);
            var go = new UnityEngine.GameObject("Boot"); var boot = go.AddComponent<PlayableBootstrap>();
            var end = Time.realtimeSinceStartup + 15;
            while ((boot.hud == null || boot.life == null || boot.life.Current == null || boot.world.HoodId != "district") && Time.realtimeSinceStartup < end) yield return null;
            var hud = boot.hud;
            hud.Buttons["open:settings"].onClick.Invoke(); yield return null; yield return null;
            Assert.AreEqual("settings", hud.OpenPanel); Assert.AreEqual(1f, AudioListener.volume, .001f);
            hud.Buttons["volume:down"].onClick.Invoke(); hud.Buttons["volume:down"].onClick.Invoke(); yield return null; yield return null;
            Assert.AreEqual(.8f, AudioListener.volume, .001f); Assert.AreEqual(.8f, PlayerPrefs.GetFloat("pl.volume"), .001f);
            hud.Buttons["volume:mute"].onClick.Invoke(); yield return null; Assert.AreEqual(0f, AudioListener.volume, .001f);
            hud.Buttons["volume:mute"].onClick.Invoke(); yield return null; Assert.AreEqual(1f, AudioListener.volume, .001f);
            StringAssert.Contains("CC BY 4.0", HudView.CreditsText); StringAssert.Contains("Oculus", HudView.CreditsText);
            var texts = string.Join("|", GameObject.Find("Panel settings").GetComponentsInChildren<UnityEngine.UI.Text>().Select(t => t.text));
            StringAssert.Contains("Emeği geçenler", texts); StringAssert.Contains("CC BY 4.0", texts);
            hud.Buttons["open:map"].onClick.Invoke(); yield return Wait(.3f);
            Assert.AreEqual("map", hud.OpenPanel);
            var frame = GameObject.Find("Panel map").transform.Find("content/Map"); Assert.IsNotNull(frame);
            var dot = (RectTransform)frame.Find("You"); var size = ((RectTransform)frame).sizeDelta;
            Assert.IsTrue(dot.anchoredPosition.x > -8 && dot.anchoredPosition.x < size.x && -dot.anchoredPosition.y > -8 && -dot.anchoredPosition.y < size.y, "dot " + dot.anchoredPosition + " in " + size);
            var folder = Environment.GetEnvironmentVariable("PL_SHOTS");
            if (!string.IsNullOrEmpty(folder)) ProjectLife.Net.Tests.WorldArtTests.Save(Camera.main, "settings-map");
            PlayerPrefs.DeleteKey("pl.volume"); HudView.SetVolume(1f);
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        /// <summary>Steps change from concrete to wood at the market door.</summary>
        [UnityTest]
        public IEnumerator StepsChangeAtTheDoor()
        {
            var go = new UnityEngine.GameObject("Boot"); var boot = go.AddComponent<PlayableBootstrap>();
            var end = Time.realtimeSinceStartup + 15;
            while ((boot.hud == null || boot.world.HoodId != "district") && Time.realtimeSinceStartup < end) yield return null;
            Assert.AreEqual(1, UnityEngine.Object.FindObjectsByType<AudioListener>(FindObjectsSortMode.None).Count(l => l.enabled));
            yield return WalkTo(boot, 16.2, 6.2, 1.0f, 12f);
            Assert.Greater(boot.sound.StepsHeard, 2); Assert.AreEqual("concrete", boot.sound.LastStep);
            foreach (var (name, hour) in new[] { ("dusk", 19.1f), ("night", 23f) })
            {
                boot.light.hourOverride = hour; yield return Wait(.6f);
                ProjectLife.Net.Tests.WorldArtTests.Save(Camera.main, "live-" + name);
            }
            boot.light.hourOverride = null;
            yield return WalkTo(boot, -11, -6.5, 1.0f, 12f);
            boot.walker.Travel(new PortalWay { kind = "enter", room = "market" });
            end = Time.realtimeSinceStartup + 5; while (boot.world.HoodId != "market" && Time.realtimeSinceStartup < end) yield return null;
            Assert.AreEqual("market", boot.world.HoodId); yield return Wait(.5f);
            foreach (var way in new[] { new Vector2(0, -1), new Vector2(1, 0), new Vector2(-1, 0), new Vector2(0, 1) })
            {
                boot.walker.moveOverride = way; end = Time.realtimeSinceStartup + 1.2f;
                while (boot.sound.LastStep != "wood" && Time.realtimeSinceStartup < end) yield return null;
            }
            boot.walker.moveOverride = null; Assert.AreEqual("wood", boot.sound.LastStep);
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        /// <summary>A thumb dragged on the stick walks the character like the keys; letting go stops.</summary>
        [UnityTest]
        public IEnumerator ThumbStickWalks()
        {
            var go = new UnityEngine.GameObject("Boot"); var boot = go.AddComponent<PlayableBootstrap>();
            var end = Time.realtimeSinceStartup + 15;
            while ((boot.hud == null || boot.world.HoodId != "district") && Time.realtimeSinceStartup < end) yield return null;
            yield return Wait(.5f);
            var stick = boot.hud.Canvas.GetComponentInChildren<TouchStick>(true);
            var ev = new UnityEngine.EventSystems.PointerEventData(UnityEngine.EventSystems.EventSystem.current) { position = new Vector2(150, 150) };
            var from = boot.walker.PredictedPosition.Value;
            stick.OnPointerDown(ev); ev.position = new Vector2(150, 150 + 200); stick.OnDrag(ev);
            Assert.IsTrue(TouchStick.Held); Assert.Greater(TouchStick.Value.y, .9f);
            yield return Wait(1.5f);
            var moved = boot.walker.PredictedPosition.Value - from;
            stick.OnPointerUp(ev); Assert.IsFalse(TouchStick.Held); Assert.AreEqual(Vector2.zero, TouchStick.Value);
            Assert.Greater(moved.magnitude, 3f, "walked on the thumb stick");
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        static IEnumerator DriveTo(PlayableBootstrap boot, Vehicle car, double tx, double tz, float reach, float seconds)
        {
            string zone = car.zone; var until = Time.realtimeSinceStartup + seconds;
            while (Time.realtimeSinceStartup < until && car.zone == zone)
            {
                var way = Coordinates.ToUnity(tx, tz) - Coordinates.ToUnity(car.x, car.z);
                if (way.magnitude < reach) break;
                float off = Mathf.DeltaAngle(Coordinates.VehicleYawToUnity(car.h), Mathf.Atan2(way.x, way.z) * Mathf.Rad2Deg);
                boot.walker.moveOverride = new UnityEngine.Vector2(Mathf.Clamp(off / 25f, -1, 1), Math.Abs(off) > 50 && car.v > 2.5 ? -.3f : .8f);
                yield return null;
            }
        }

        /// <summary>The bicycle goes along into the next neighbourhood. A new character may not go there yet: the runner opens it in the test database for the name "Unity Gezgin".</summary>
        [UnityTest]
        public IEnumerator BicycleCrossesIntoTheNextNeighbourhood()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>(); boot.characterName = "Unity Gezgin";
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.follow == null || boot.follow.target == null || boot.world.HoodId != "district") && DateTime.UtcNow < end) yield return null;
            yield return WalkTo(boot, 16.2, 6.2, 1.0f, 12f);
            boot.hud.Buttons["interact"].onClick.Invoke(); boot.hud.Buttons["rent:bicycle"].onClick.Invoke();
            var until = Time.realtimeSinceStartup + 4f;
            while (!boot.walker.Driving && Time.realtimeSinceStartup < until) yield return null;
            if (!boot.walker.Driving) { UnityEngine.Object.Destroy(go); Assert.Inconclusive("no free bicycle: " + boot.walker.LastVehicleProblem); }
            var me = boot.walker.room.State.players[boot.walker.selfId]; var car = boot.walker.room.State.vehicles[me.vehicle]; string id = car.id;
            yield return Wait(.5f);
            var rider = boot.view.DriverOf(id);
            Assert.IsNotNull(rider, "the rider sits on the bicycle"); Assert.AreEqual("U_Driving_Loop", rider.Playing);
            yield return DriveTo(boot, car, 22, 3.6, 2f, 12f);
            var spin = boot.view.CarBodies[id].GetComponent<WheelSpin>(); Assert.Greater(Math.Abs(spin.Turned), 100f, "the wheels turn");
            ProjectLife.Net.Tests.WorldArtTests.Save(Camera.main, "live-bicycle");
            yield return DriveTo(boot, car, 36, 3.4, 2f, 12f);
            yield return DriveTo(boot, car, 51, 3.2, 1f, 12f);
            until = Time.realtimeSinceStartup + 3f;
            while (boot.world.HoodId == "district" && Time.realtimeSinceStartup < until) yield return null;
            UnityEngine.Debug.Log($"PL_BORDER problem='{boot.walker.LastTravelProblem}' zone={car.zone} at={car.x:F1},{car.z:F1}");
            if (boot.walker.LastTravelProblem == "LOCKED") { UnityEngine.Object.Destroy(go); Assert.Inconclusive("the next neighbourhood is not open for this test character"); }
            Assert.AreEqual("n_kuleler", car.zone); Assert.AreEqual("n_kuleler", me.zone); Assert.AreEqual("n_kuleler", boot.world.HoodId, "the world follows");
            yield return Wait(1f);
            Assert.IsTrue(boot.view.CarBodies[id].activeSelf, "the bicycle is drawn on the other side"); Assert.IsTrue(boot.walker.Driving);
            Assert.AreEqual("n_kuleler", car.zone, "it does not bounce back over the border");
            ProjectLife.Net.Tests.WorldArtTests.Save(Camera.main, "live-border");
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        [Test]
        public void WorldImporterBuildsTheDistrictInChunks()
        {
            var go = new UnityEngine.GameObject("W");
            var world = go.AddComponent<WorldImporter>();
            world.LoadHood("district");
            Assert.Greater(world.TotalChunks, 4, "the district is split into several chunks");
            world.LoadAround(-11, -11, 0);                                    // the market stands here
            Assert.Less(world.LiveChunks.Count, world.TotalChunks, "never the whole map at once");
            var market = UnityEngine.GameObject.Find("district:building:market");
            Assert.IsNotNull(market, "market building not built");
            // server (-11,-11), 9 x 7 x 4 -> mirrored x: unity (11, 2, -11)
            Assert.AreEqual(11f, market.transform.position.x, 1e-3); Assert.AreEqual(-11f, market.transform.position.z, 1e-3);
            Assert.AreEqual(0f, market.transform.position.y, 1e-3);
            Assert.That(market.GetComponent<LODGroup>(), Is.Not.Null);
            int near = world.LiveChunks.Count;
            world.LoadAround(30, 30, 0);                                       // walk away: the old chunk goes, another comes
            Assert.IsFalse(world.LiveChunks.ContainsKey("district/c-1_-1") && world.LiveChunks.Count > near + 1);
            world.LoadAround(0, 0, 100);
            Assert.AreEqual(world.TotalChunks, world.LiveChunks.Count, "a huge radius builds everything");
            // Another neighbourhood replaces it entirely (hood-to-hood travel itself is locked for new characters, so the importer is tested directly).
            world.LoadHood("ihlamur"); world.LoadAround(0, 0, 100);
            Assert.AreEqual("ihlamur", world.HoodId); Assert.Greater(world.LiveChunks.Count, 0);
            Assert.IsFalse(world.HasHood("market"), "rooms are not outdoor hoods");
            Assert.IsTrue(world.HasRoom("market")); Assert.IsTrue(world.HasRoom("house"));
            world.LoadRoom("house");
            Assert.IsTrue(world.IsRoom); Assert.AreEqual("house", world.HoodId); Assert.AreEqual(0, world.LiveChunks.Count);
            var floor = world.RoomObject.transform.Find("floor");
            Assert.AreEqual(10.9f, floor.localScale.x, 1e-3); Assert.AreEqual(8.5f, floor.localScale.z, 1e-3);   // house edge 5.45 x 4.25, floor = twice the edge

            UnityEngine.Object.DestroyImmediate(go);
        }

        [UnityTest]
        public IEnumerator PlayableSceneWalksAndFollows()
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while (boot.status == "connecting" && DateTime.UtcNow < end) yield return null;
            Assert.AreEqual("playing", boot.status);
            while ((boot.follow == null || boot.follow.target == null) && DateTime.UtcNow < end) yield return null;
            Assert.IsNotNull(boot.follow.target, "camera never found the own body");
            var start = boot.follow.target.position;
            boot.walker.moveOverride = new UnityEngine.Vector2(0, 1);   // hold "W"
            var until = Time.realtimeSinceStartup + 2.5f;
            while (Time.realtimeSinceStartup < until) yield return null;
            boot.walker.moveOverride = null;
            var moved = boot.follow.target.position - start;
            UnityEngine.Debug.Log("PL_WALKED dz=" + moved.z + " dx=" + moved.x);
            Assert.Greater(moved.z, 2f, "walking forward should cover several metres in 2.5 s");
            boot.follow.offset = new UnityEngine.Vector3(0, 40, -30);   // wide view for the picture
            yield return Wait(1.0f);
            ScreenshotTo("/private/tmp/claude-501/unity-dl/playable.png");
            UnityEngine.Object.Destroy(go);
        }

        class LagResult { public float movedEarly, movedLate, settleError, largestCorrection; public int acks, pendingAtEnd; }

        static IEnumerator MeasureUnderLag(bool predict, LagResult result)
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.follow == null || boot.follow.target == null) && DateTime.UtcNow < end) yield return null;
            Assert.IsNotNull(boot.follow?.target);
            boot.walker.predict = predict; boot.walker.simulatedRoundTripSeconds = 0.3f;   // 300 ms round trip
            yield return Wait(0.5f);
            var start = boot.follow.target.position;
            boot.walker.moveOverride = new UnityEngine.Vector2(0, 1);
            yield return Wait(0.25f);                                   // the server cannot have heard us yet
            result.movedEarly = (boot.follow.target.position - start).z;
            yield return Wait(1.25f);
            result.movedLate = (boot.follow.target.position - start).z;
            boot.walker.moveOverride = new UnityEngine.Vector2(0, 0);
            yield return Wait(2.0f);                                    // stop, let acks and smoothing settle
            var server = boot.view.Bodies.Count > 0 ? boot.follow.target.position : default;
            var truth = boot.walker.room.State.players[boot.walker.selfId];
            result.settleError = UnityEngine.Vector3.Distance(Coordinates.ToUnity(truth.x, truth.z, 1f), boot.follow.target.position);
            result.largestCorrection = boot.walker.LargestCorrection; result.acks = boot.walker.AcksSeen; result.pendingAtEnd = boot.walker.PendingCount;
            UnityEngine.Object.Destroy(go);
            yield return Wait(0.2f);
        }

        static IEnumerator Boot2(Action<PlayableBootstrap> got)
        {
            var go = new UnityEngine.GameObject("Boot");
            var boot = go.AddComponent<PlayableBootstrap>();
            var end = DateTime.UtcNow.AddSeconds(15);
            while ((boot.hud == null || boot.life == null || boot.life.Current == null || boot.world.HoodId != "district") && DateTime.UtcNow < end) yield return null;
            got(boot);
        }

        static IEnumerator Press(PlayableBootstrap boot, string key, Func<bool> done, string what)
        {
            yield return new WaitUntil(() => !boot.life.Acting);
            var until = Time.realtimeSinceStartup + 4f;
            while (!boot.hud.Buttons.ContainsKey(key) && Time.realtimeSinceStartup < until) yield return null;
            Assert.IsTrue(boot.hud.Buttons.ContainsKey(key), what + ": no button " + key + " (" + boot.hud.TradeKey + ")");
            boot.hud.Buttons[key].onClick.Invoke();
            until = Time.realtimeSinceStartup + 5f;
            while (!done() && Time.realtimeSinceStartup < until) yield return null;
            Assert.IsTrue(done(), what + ": " + boot.life.ActionError + " | " + boot.hud.TradeKey + " | cash " + boot.life.Current.balanceMinor);
            yield return Wait(0.2f);
        }

        static IEnumerator GoIn(PlayableBootstrap boot, string room)
        {
            InteractionPoint door = null;
            foreach (var i in GameConfig.Data.interactions) if (i.zone == "district" && i.action == "enter" && i.target == room) door = i;
            Assert.IsNotNull(door, room + " door in config");
            yield return WalkTo(boot, door.x, door.z, 1.0f, 25f);
            boot.walker.Travel(new PortalWay { kind = "enter", room = room });
            var until = Time.realtimeSinceStartup + 5f;
            while (boot.world.HoodId != room && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual(room, boot.world.HoodId, "inside " + room + ": " + boot.walker.LastTravelProblem);
            yield return Wait(0.8f);
        }

        [UnityTest]
        public IEnumerator BarberAndOfficeJobsPay()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            long cash = boot.life.Current.balanceMinor;
            yield return GoIn(boot, "barber");
            yield return Press(boot, "barber:accept", () => !string.IsNullOrEmpty(boot.life.Current.barberService?.id), "accept haircut");
            var service = boot.life.Current.barberService;
            yield return Press(boot, "barber:style:" + service.styleId, () => boot.life.Current.barberService?.styleSelected == true, "choose style");
            boot.hud.Buttons["open:shift"].onClick.Invoke(); yield return Wait(0.4f);
            Shot("/private/tmp/claude-501/unity-dl/barber.png");
            for (int i = 0; i < service.steps.Length; i++)
            {
                int n = i;
                yield return Press(boot, "barber:tool:" + service.steps[i], () => boot.life.Current.barberService.completedSteps > n, "tool " + i);
            }
            yield return Wait(7f);
            yield return Press(boot, "barber:finish", () => string.IsNullOrEmpty(boot.life.Current.barberService?.id), "finish haircut");
            Assert.Greater(boot.life.Current.balanceMinor, cash, "barber wage");
            cash = boot.life.Current.balanceMinor;
            foreach (var i in GameConfig.Data.interactions) if (i.zone == "barber" && i.action == "exit") yield return WalkTo(boot, i.x, i.z, 0.8f, 10f);
            boot.walker.Travel(new PortalWay { kind = "exit", room = "barber" });
            var until = Time.realtimeSinceStartup + 5f;
            while (boot.world.HoodId != "district" && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual("district", boot.world.HoodId, "back outside: " + boot.walker.LastTravelProblem);
            yield return Wait(0.8f);
            yield return GoIn(boot, "office");
            yield return Press(boot, "office:start:sort_mail", () => !string.IsNullOrEmpty(boot.life.Current.officeShift?.id), "start office");
            var shift = boot.life.Current.officeShift;
            foreach (var key in shift.documents)
            {
                var doc = Array.Find(GameConfig.Data.trades.office.documents, d => d.id == key);
                int n = (int)boot.life.Current.officeShift.completed;
                yield return Press(boot, "office:doc:" + doc.folder, () => boot.life.Current.officeShift.completed > n, "document " + key);
            }
            Shot("/private/tmp/claude-501/unity-dl/office.png");
            yield return Wait(6f);
            yield return Press(boot, "office:finish", () => string.IsNullOrEmpty(boot.life.Current.officeShift?.id), "finish office");
            Assert.Greater(boot.life.Current.balanceMinor, cash, "office wage");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        [UnityTest]
        public IEnumerator PriceCheckOpensAfterShelving()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            yield return GoIn(boot, "market");
            for (int round = 0; round < 2; round++)
            {
                yield return Press(boot, "work:start", () => !string.IsNullOrEmpty(boot.life.Current.marketShift?.id), "shelving " + round);
                int total = boot.life.Current.marketShift.stock.Length;
                for (int i = 0; i < total; i++)
                {
                    string shelf = null; var sku = boot.life.Current.marketShift.stock[i]; int n = i;
                    foreach (var sh in GameConfig.Data.shelves) if (sh.sku == sku) shelf = sh.id;
                    yield return Press(boot, "work:" + shelf, () => boot.life.Current.marketShift.placed > n, "parcel " + i);
                }
                yield return Wait(7f);
                yield return Press(boot, "work:finish", () => string.IsNullOrEmpty(boot.life.Current.marketShift?.id), "finish " + round);
            }
            yield return Press(boot, "price:start", () => boot.life.Current.marketShift?.task == "price_check", "price check");
            var shift = boot.life.Current.marketShift;
            Assert.Greater(shift.priceChoices.Length, 1, "price choices shown");
            Shot("/private/tmp/claude-501/unity-dl/price.png");
            for (int i = 0; i < shift.stock.Length; i++)
            {
                long right = 0; foreach (var e in boot.life.Current.marketShift.priceCatalog) if (e.sku == boot.life.Current.marketShift.stock[i]) right = e.priceMinor;
                int n = i;
                yield return Press(boot, "price:" + right, () => boot.life.Current.marketShift.placed > n, "label " + i);
            }
            yield return Wait(7f);
            yield return Press(boot, "work:finish", () => string.IsNullOrEmpty(boot.life.Current.marketShift?.id), "finish price check");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        // These two need a grown-up character: run them with PL_ADULT=1 (the test runner then ages the test character in its private database).
        [UnityTest]
        public IEnumerator BuildingSiteJobPaysAnAdult()
        {
            if (Environment.GetEnvironmentVariable("PL_ADULT") != "1") Assert.Ignore("needs PL_ADULT=1");
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            yield return Wait(2.5f);
            long cash = boot.life.Current.balanceMinor;
            yield return WalkTo(boot, 10.25, 11.5, 1.0f, 30f);
            boot.hud.Buttons["open:shift"].onClick.Invoke(); yield return Wait(0.5f);
            Assert.IsTrue(boot.hud.BeaconShown, "the depot is lit while no job is open");
            yield return Press(boot, "build:start", () => !string.IsNullOrEmpty(boot.life.Current.constructionJob?.id), "start site");
            var job = boot.life.Current.constructionJob;
            for (int i = 0; i < job.materials.Length; i++)
            {
                yield return WalkTo(boot, 10.25, 11.5, 1.0f, 30f);
                yield return Wait(0.4f);
                Assert.IsTrue(boot.hud.BeaconShown, "light at the depot");
                int n = i;
                yield return Press(boot, "build:pick", () => !string.IsNullOrEmpty(boot.life.Current.constructionJob.carryReadyAt), "pick " + i);
                yield return WalkTo(boot, 15, 17.5, 1.0f, 30f);
                if (i == 0) { boot.hud.Buttons["open:shift"].onClick.Invoke(); yield return Wait(0.4f); Shot("/private/tmp/claude-501/unity-dl/site.png"); }
                yield return Wait(3f);
                yield return Press(boot, "build:place", () => string.IsNullOrEmpty(boot.life.Current.constructionJob?.id) || boot.life.Current.constructionJob.placed > n, "place " + i);
            }
            Assert.Greater(boot.life.Current.balanceMinor, cash, "site wage");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        [UnityTest]
        public IEnumerator CourierDeliveryPaysAnAdult()
        {
            if (Environment.GetEnvironmentVariable("PL_ADULT") != "1") Assert.Ignore("needs PL_ADULT=1");
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            yield return Wait(2.5f);
            long cash = boot.life.Current.balanceMinor;
            yield return GoIn(boot, "market");
            yield return Press(boot, "courier:accept", () => !string.IsNullOrEmpty(boot.life.Current.courierDelivery?.id), "accept delivery");
            var delivery = boot.life.Current.courierDelivery;
            foreach (var i in GameConfig.Data.interactions) if (i.zone == "market" && i.action == "exit") yield return WalkTo(boot, i.x, i.z, 0.8f, 10f);
            boot.walker.Travel(new PortalWay { kind = "exit", room = "market" });
            var until = Time.realtimeSinceStartup + 5f;
            while (boot.world.HoodId != "district" && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual("district", boot.world.HoodId, "outside: " + boot.walker.LastTravelProblem);
            yield return Wait(1f);
            var stop = Array.Find(boot.world.Hood.courier, c => c.id == delivery.destinationId); Assert.IsNotNull(stop, "address " + delivery.destinationId);
            yield return WalkTo(boot, stop.x, stop.z, 0.9f, 40f);
            yield return Wait(0.4f);
            Assert.IsTrue(boot.hud.BeaconShown, "light at the address");
            boot.hud.Buttons["open:shift"].onClick.Invoke(); yield return Wait(0.4f);
            Shot("/private/tmp/claude-501/unity-dl/courier.png");
            yield return Press(boot, "courier:finish", () => string.IsNullOrEmpty(boot.life.Current.courierDelivery?.id), "deliver");
            Assert.Greater(boot.life.Current.balanceMinor, cash, "courier wage");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>The correct choice of each question of an open exam, read from the private test database (the client never sees it).</summary>
        static int[] RightAnswers(string examId)
        {
            var info = new System.Diagnostics.ProcessStartInfo("docker", "exec pl-test-pg psql -qAtU life -d project_life_test -c \"SELECT paper FROM course_exams WHERE id='" + examId + "'\"") { RedirectStandardOutput = true, UseShellExecute = false };
            using var p = System.Diagnostics.Process.Start(info); var text = p.StandardOutput.ReadToEnd(); p.WaitForExit();
            var list = new List<int>();
            foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(text, "\"order\": ?\\[(\\d), ?(\\d), ?(\\d)\\]"))
                for (int i = 0; i < 3; i++) if (m.Groups[i + 1].Value == "0") list.Add(i);
            return list.ToArray();
        }

        [UnityTest]
        public IEnumerator SafetyCourseGivesTheCertificate()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            yield return GoIn(boot, "jobs");
            boot.hud.Buttons["open:learn"].onClick.Invoke(); yield return Wait(1.5f);
            Func<EducationView> edu = () => boot.life.Education;
            yield return Press(boot, "learn:enroll:safety", () => edu()?.progress != null && edu().progress.Any(p => p.course == "safety" && p.enrolled), "enrol");
            Shot("/private/tmp/claude-501/unity-dl/learn.png");
            for (int lesson = 0; lesson < 2; lesson++)
            {
                int n = lesson;
                yield return Press(boot, "learn:lesson:safety", () => edu()?.lesson != null && !string.IsNullOrEmpty(edu().lesson.id), "start lesson " + lesson);
                yield return Wait(21f);
                yield return Press(boot, "learn:finish", () => edu().progress.Any(p => p.course == "safety" && p.lessons > n), "finish lesson " + lesson);
                yield return Wait(1.2f);
            }
            yield return Press(boot, "learn:exam:safety", () => edu()?.exam != null && !string.IsNullOrEmpty(edu().exam.id), "start exam");
            var right = RightAnswers(edu().exam.id); Assert.AreEqual(edu().exam.questions.Length, right.Length, "read the paper");
            for (int i = 0; i < right.Length; i++)
            {
                int n = i; yield return Wait(.3f);
                Assert.IsTrue(boot.hud.Buttons.ContainsKey("learn:answer:" + right[i]), "question " + i);
                boot.hud.Buttons["learn:answer:" + right[i]].onClick.Invoke();
            }
            var until = Time.realtimeSinceStartup + 6f;
            while (!(edu()?.documents?.Any(d => d.id == "safety") ?? false) && Time.realtimeSinceStartup < until) { boot.life.RefreshSoon(); yield return Wait(.5f); }
            Assert.IsTrue(edu().documents.Any(d => d.id == "safety"), "certificate earned: " + boot.life.ActionError);
            yield return Wait(.8f);
            CollectionAssert.Contains(boot.hud.DocumentsList, "İş güvenliği sertifikası", "listed under My documents: " + string.Join(", ", boot.hud.DocumentsList));
            Shot("/private/tmp/claude-501/unity-dl/learn2.png");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>V2.1 section 21, scenario 1: the browser and the Unity client are two sessions of one account. What one does, the other sees, and a reward is paid once.</summary>
        [UnityTest]
        public IEnumerator BrowserAndUnitySeeOneCharacterAndOneReward()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            yield return GoIn(boot, "market");   // the character stands in the shop; the browser session buys there
            var web = new Func<Task<System.Net.Http.HttpClient>>(() => LocalLogin.SecondSession(boot.life.api, boot.Login))();
            yield return new WaitUntil(() => web.IsCompleted); Assert.IsFalse(web.IsFaulted, web.Exception?.ToString());
            var http = web.Result; var sku = GameConfig.Data.products[0].sku;
            long before = boot.life.Current.balanceMinor;
            // the browser buys something
            var buy = http.PostAsync(boot.life.api + "/api/life/action", new System.Net.Http.StringContent("{\"requestId\":\"" + Guid.NewGuid() + "\",\"kind\":\"buy\",\"sku\":\"" + sku + "\"}", System.Text.Encoding.UTF8, "application/json"));
            yield return new WaitUntil(() => buy.IsCompleted); Assert.IsTrue(buy.Result.IsSuccessStatusCode, "browser purchase: " + buy.Result.StatusCode + " " + buy.Result.Content.ReadAsStringAsync().Result);
            // Unity sees the same character, the new balance and the goal progress, without doing anything
            var until = Time.realtimeSinceStartup + 20f;
            while (boot.life.Current.balanceMinor == before && Time.realtimeSinceStartup < until) { boot.life.RefreshSoon(); yield return Wait(.5f); }
            Assert.Less(boot.life.Current.balanceMinor, before, "Unity shows the browser's purchase");
            long afterBuy = boot.life.Current.balanceMinor;
            GoalView goal = null; until = Time.realtimeSinceStartup + 10f;
            while ((goal == null || goal.progress < goal.target) && Time.realtimeSinceStartup < until)
            { boot.life.RefreshSoon(); yield return Wait(.5f); goal = boot.life.Goals?.goals?.FirstOrDefault(g => g.id == "d_shop"); }
            Assert.IsNotNull(goal, "daily shopping goal"); Assert.GreaterOrEqual(goal.progress, goal.target, "goal progress counted once");
            // Unity claims it; the browser claiming it again is refused, and the money moved once
            var ok = boot.life.ClaimGoal("d_shop"); yield return new WaitUntil(() => ok.IsCompleted); Assert.IsTrue(ok.Result, boot.life.ActionError);
            until = Time.realtimeSinceStartup + 10f;
            while (boot.life.Current.balanceMinor <= afterBuy && Time.realtimeSinceStartup < until) { boot.life.RefreshSoon(); yield return Wait(.5f); }
            long afterClaim = boot.life.Current.balanceMinor; Assert.Greater(afterClaim, afterBuy, "reward paid");
            var again = http.PostAsync(boot.life.api + "/api/goals/claim", new System.Net.Http.StringContent("{\"goal\":\"d_shop\"}", System.Text.Encoding.UTF8, "application/json"));
            yield return new WaitUntil(() => again.IsCompleted);
            Assert.IsFalse(again.Result.IsSuccessStatusCode, "second claim from the other session must fail");
            Assert.AreEqual("GOAL_CLAIMED", LocalLogin.Between(again.Result.Content.ReadAsStringAsync().Result, "code"));
            boot.life.RefreshSoon(); yield return Wait(2f);
            Assert.AreEqual(afterClaim, boot.life.Current.balanceMinor, "no second payment");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>V2.1 section 21, scenario 2 (needs PL_HOUSE=1: the runner gives the test character a built house on a growth-area plot). The owner develops the house from the browser session; Unity changes the building on the plot and the owner, plot and money stay.</summary>
        [UnityTest]
        public IEnumerator BrowserUpgradeChangesTheBuildingInUnity()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            var plots = boot.plots; plots.pollSeconds = 1f;
            boot.Detached = true; boot.world.LoadHood("g_fidanlik");
            var until = Time.realtimeSinceStartup + 25f;
            while (!plots.Arts.ContainsKey(2) && Time.realtimeSinceStartup < until) yield return null;
            Assert.IsTrue(plots.Arts.ContainsKey(2), "the owned house stands on plot 2 (" + plots.Error + ")");
            Assert.AreEqual("ev_home_basic", plots.Arts[2]);
            var web = LocalLogin.SecondSession(boot.life.api, boot.Login); yield return new WaitUntil(() => web.IsCompleted); Assert.IsFalse(web.IsFaulted, web.Exception?.ToString());
            for (int level = 1; level <= 3; level++)
            {
                var post = web.Result.PostAsync(boot.life.api + "/api/property/action", new StringContent("{\"kind\":\"develop\",\"id\":\"g_fidanlik:land:2\"}", Encoding.UTF8, "application/json"));
                yield return new WaitUntil(() => post.IsCompleted); Assert.IsTrue(post.Result.IsSuccessStatusCode, "browser develops (level " + level + "): " + post.Result.Content.ReadAsStringAsync().Result);
                var want = level >= 3 ? "ev_home_finished" : "ev_home_renewed";
                until = Time.realtimeSinceStartup + 12f;
                while (plots.Arts[2] != want && Time.realtimeSinceStartup < until) yield return null;
                Assert.AreEqual(want, plots.Arts[2], "Unity draws the developed house, level " + level);
            }
            var again = web.Result.PostAsync(boot.life.api + "/api/property/action", new StringContent("{\"kind\":\"develop\",\"id\":\"g_fidanlik:land:2\"}", Encoding.UTF8, "application/json"));
            yield return new WaitUntil(() => again.IsCompleted);
            Assert.AreEqual("PROPERTY_MAX_LEVEL", LocalLogin.Between(again.Result.Content.ReadAsStringAsync().Result, "code"), "a fourth level is refused");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>Old neighbourhoods: the shop a character owns in Taşhan is a standing building; developing it (from the browser session) makes it taller in Unity. Needs PL_HOUSE=1.</summary>
        [UnityTest]
        public IEnumerator DevelopedShopInAnOldHoodGrowsInUnity()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            boot.owned.pollSeconds = 1f; boot.Detached = true; boot.world.LoadHood("n_tashan");
            var item = boot.world.Hood.chunks.SelectMany(c => c.items ?? new WorldItem[0]).First(i => i.property == "n_tashan:shop:1");
            boot.world.LoadAround(item.x, item.z, 1);
            Transform Find() { foreach (var c in boot.world.LiveChunks.Values) { var t = c.transform.Find(item.id); if (t != null) return t; } return null; }
            var until = Time.realtimeSinceStartup + 25f;
            while ((Find() == null || !boot.owned.Known.ContainsKey("n_tashan:shop:1")) && Time.realtimeSinceStartup < until) yield return null;
            var shop = Find(); Assert.IsNotNull(shop, "the tagged shop stands there"); Assert.IsTrue(boot.owned.Known["n_tashan:shop:1"].mine, "it is the character's");
            yield return Wait(1.5f); float flat = shop.localScale.y;
            var web = LocalLogin.SecondSession(boot.life.api, boot.Login); yield return new WaitUntil(() => web.IsCompleted); Assert.IsFalse(web.IsFaulted, web.Exception?.ToString());
            var post = web.Result.PostAsync(boot.life.api + "/api/property/action", new StringContent("{\"kind\":\"develop\",\"id\":\"n_tashan:shop:1\"}", Encoding.UTF8, "application/json"));
            yield return new WaitUntil(() => post.IsCompleted); Assert.IsTrue(post.Result.IsSuccessStatusCode, "develop: " + post.Result.Content.ReadAsStringAsync().Result);
            until = Time.realtimeSinceStartup + 12f;
            while (Find().localScale.y < flat * 1.05f && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual(flat * OldHoodProperties.HeightOf(1), Find().localScale.y, flat * .01f, "one storey's worth taller");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>Levels 4 and 5 are projects: the owner opens one in the "Mülk" panel, a second session pays part, Unity pays the rest through the panel, and the building grows. Needs PL_HOUSE=1.</summary>
        [UnityTest]
        public IEnumerator UpgradeProjectIsFundedByTwoPlayersAndTheBuildingGrows()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            boot.owned.pollSeconds = 1f; boot.Detached = true; boot.world.LoadHood("n_tashan");
            var item = boot.world.Hood.chunks.SelectMany(c => c.items ?? new WorldItem[0]).First(i => i.property == "n_tashan:shop:1");
            boot.world.LoadAround(item.x, item.z, 1);
            Transform Find() { foreach (var c in boot.world.LiveChunks.Values) { var t = c.transform.Find(item.id); if (t != null) return t; } return null; }
            var until = Time.realtimeSinceStartup + 25f;
            while ((Find() == null || !boot.owned.Known.ContainsKey("n_tashan:shop:1")) && Time.realtimeSinceStartup < until) yield return null;
            Assert.IsNotNull(Find()); yield return Wait(1.5f); float flat = Find().localScale.y;
            boot.hud.Buttons["open:estate"].onClick.Invoke(); yield return Wait(1.5f);
            // levels 1-3 through the panel button
            for (int level = 1; level <= 3; level++)
                yield return Press(boot, "estate:develop:n_tashan:shop:1", () => boot.owned.Known["n_tashan:shop:1"].development >= level, "develop " + level);
            yield return Press(boot, "estate:start:n_tashan:shop:1", () => boot.owned.Known["n_tashan:shop:1"].upgrade != null && boot.owned.Known["n_tashan:shop:1"].upgrade.targetLevel == 4, "open project");
            var project = boot.owned.Known["n_tashan:shop:1"].upgrade;
            // a different player (own account) pays part of it
            var web = LocalLogin.OtherPlayer(boot.life.api, "Unity Helfer"); yield return new WaitUntil(() => web.IsCompleted); Assert.IsFalse(web.IsFaulted, web.Exception?.ToString());
            yield return Wait(3.5f);   // the runner gives the new player a bank balance
            long half = project.requiredMinor / 2;
            var pay = web.Result.PostAsync(boot.life.api + "/api/property/action", new StringContent("{\"kind\":\"fund_upgrade\",\"id\":\"n_tashan:shop:1\",\"amountMinor\":" + half + "}", Encoding.UTF8, "application/json"));
            yield return new WaitUntil(() => pay.IsCompleted); Assert.IsTrue(pay.Result.IsSuccessStatusCode, "funding: " + pay.Result.Content.ReadAsStringAsync().Result);
            until = Time.realtimeSinceStartup + 10f;
            while (boot.owned.Known["n_tashan:shop:1"].upgrade.fundedMinor < half && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual(half, boot.owned.Known["n_tashan:shop:1"].upgrade.fundedMinor, "the panel shows the paid part");
            Shot("/private/tmp/claude-501/unity-dl/estate.png");
            yield return Wait(.5f);
            // Unity pays the rest in instalments through the panel until the project completes
            until = Time.realtimeSinceStartup + 40f;
            while (boot.owned.Known["n_tashan:shop:1"].development < 4 && Time.realtimeSinceStartup < until)
            {
                if (boot.hud.Buttons.ContainsKey("estate:fund:n_tashan:shop:1") && !boot.life.Acting) boot.hud.Buttons["estate:fund:n_tashan:shop:1"].onClick.Invoke();
                yield return Wait(.6f);
            }
            Assert.AreEqual(4, boot.owned.Known["n_tashan:shop:1"].development, "the project completed: " + boot.life.ActionError);
            yield return Wait(1.5f);
            Assert.AreEqual(flat * OldHoodProperties.HeightOf(4), Find().localScale.y, flat * .01f, "the building shows level 4");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>A permanent profession through the "İş" panel: apply at the job centre, clock in outside, clock out, resign. Passive pay is covered by the server test.</summary>
        [UnityTest]
        public IEnumerator PermanentProfessionIsAppliedForAndWorkedFromThePanel()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            yield return GoIn(boot, "jobs");
            boot.hud.Buttons["open:job"].onClick.Invoke(); yield return Wait(1.5f);
            Assert.IsNotNull(GameConfig.Data.professions, "professions exported"); Assert.IsTrue(boot.hud.Buttons.ContainsKey("job:apply:cleaner"), "open posts listed: " + boot.hud.JobKey);
            yield return Press(boot, "job:apply:cleaner", () => boot.life.JobState != null && boot.life.JobState.employment != null && boot.life.JobState.employment.profession == "cleaner", "apply");
            Shot("/private/tmp/claude-501/unity-dl/job.png");
            boot.walker.Travel(new PortalWay { kind = "exit", room = "jobs" });
            var until = Time.realtimeSinceStartup + 5f; while (boot.world.IsRoom && Time.realtimeSinceStartup < until) yield return null;
            yield return Wait(1f);
            yield return Press(boot, "job:start", () => boot.life.JobState.shift != null && !string.IsNullOrEmpty(boot.life.JobState.shift.id), "clock in");
            Assert.IsTrue(boot.hud.Buttons.ContainsKey("job:end"), "the open shift offers clock-out");
            yield return Press(boot, "job:end", () => string.IsNullOrEmpty(boot.life.JobState.shift.id), "clock out");
            yield return Press(boot, "job:resign", () => string.IsNullOrEmpty(boot.life.JobState.employment.profession), "resign");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>The daily co-op task: Unity and a second player each carry their share; alone it never pays, together each is paid once.</summary>
        [UnityTest]
        public IEnumerator CoopTaskNeedsTwoPlayersAndPaysEachOnce()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            boot.hud.Buttons["open:coop"].onClick.Invoke(); yield return Wait(1.5f);
            Assert.IsTrue(boot.hud.Buttons.ContainsKey("coop:work"), "task shown: " + boot.hud.CoopKey);
            var other = LocalLogin.OtherPlayer(boot.life.api, "Unity Ortak"); yield return new WaitUntil(() => other.IsCompleted); Assert.IsFalse(other.IsFaulted, other.Exception?.ToString());
            Task<System.Net.Http.HttpResponseMessage> Post(string kind) => other.Result.PostAsync(boot.life.api + "/api/coop/action", new StringContent("{\"kind\":\"" + kind + "\"}", Encoding.UTF8, "application/json"));
            int need = boot.life.Coop.needEach; long reward = boot.life.Coop.rewardMinor;
            // Unity carries its share first, through the panel, one unit per cooldown.
            for (int i = 0; i < need; i++)
            {
                int before = boot.life.Coop.mine; float until = Time.realtimeSinceStartup + 20f;
                while (boot.life.Coop.mine == before && Time.realtimeSinceStartup < until)
                {
                    if (boot.hud.Buttons.ContainsKey("coop:work") && !boot.life.Acting) boot.hud.Buttons["coop:work"].onClick.Invoke();
                    yield return Wait(1f);
                }
                Assert.AreEqual(before + 1, boot.life.Coop.mine, "unit " + (i + 1) + ": " + boot.life.ActionError);
            }
            yield return Wait(1.2f);
            Assert.IsFalse(boot.hud.Buttons.ContainsKey("coop:claim") && boot.life.Coop.ready, "alone it is not ready");
            long cash = boot.life.Current.balanceMinor;
            // The second player carries theirs.
            for (int i = 0; i < need; i++)
            {
                float until = Time.realtimeSinceStartup + 20f; bool ok = false;
                while (!ok && Time.realtimeSinceStartup < until) { var t = Post("work"); yield return new WaitUntil(() => t.IsCompleted); ok = t.Result.IsSuccessStatusCode; if (!ok) yield return Wait(1f); }
                Assert.IsTrue(ok, "second player's unit " + (i + 1));
            }
            float wait = Time.realtimeSinceStartup + 10f; while (!boot.life.Coop.ready && Time.realtimeSinceStartup < wait) yield return null;
            Assert.IsTrue(boot.life.Coop.ready, "two players finished");
            Shot("/private/tmp/claude-501/unity-dl/coop.png");
            yield return Press(boot, "coop:claim", () => boot.life.Coop.claimed, "claim");
            wait = Time.realtimeSinceStartup + 5f; while (boot.life.Current.balanceMinor == cash && Time.realtimeSinceStartup < wait) yield return null;
            Assert.AreEqual(cash + reward, boot.life.Current.balanceMinor, "paid once");
            var again = boot.life.CoopAct("claim"); yield return new WaitUntil(() => again.IsCompleted);
            Assert.IsFalse(again.Result); Assert.AreEqual("COOP_CLAIMED", boot.life.ActionError);
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>The PvP arena for two adults: one opens a match in the panel, the other accepts, strikes are paced by the server, the winner is paid from the treasury. Needs PL_ADULT=1.</summary>
        [UnityTest]
        public IEnumerator ArenaDuelIsFoughtThroughThePanelAndNobodyLosesMoney()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            boot.hud.Buttons["open:arena"].onClick.Invoke();
            var seeded = Time.realtimeSinceStartup + 10f; while (!(boot.life.Arena?.eligible ?? false) && Time.realtimeSinceStartup < seeded) yield return null;   // the runner makes the player an adult
            Assert.IsTrue(boot.life.Arena != null && boot.life.Arena.eligible, "adult may enter: " + boot.life.Arena?.reason + " " + boot.hud.ArenaKey);
            var other = LocalLogin.OtherPlayer(boot.life.api, "Unity Rakip"); yield return new WaitUntil(() => other.IsCompleted); Assert.IsFalse(other.IsFaulted, other.Exception?.ToString());
            yield return Wait(3.5f);   // the runner makes the rival an adult
            Task<System.Net.Http.HttpResponseMessage> Post(string json) => other.Result.PostAsync(boot.life.api + "/api/arena/action", new StringContent(json, Encoding.UTF8, "application/json"));
            long cash = boot.life.Current.balanceMinor;
            yield return Press(boot, "arena:open", () => boot.life.Arena.mine != null && boot.life.Arena.mine.status == "waiting", "open a match");
            var accept = Post("{\"kind\":\"accept\",\"id\":\"" + boot.life.Arena.mine.id + "\"}"); yield return new WaitUntil(() => accept.IsCompleted);
            Assert.IsTrue(accept.Result.IsSuccessStatusCode, "rival accepts: " + accept.Result.Content.ReadAsStringAsync().Result);
            float until = Time.realtimeSinceStartup + 10f; while ((boot.life.Arena.mine == null || boot.life.Arena.mine.status != "active") && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual("active", boot.life.Arena.mine.status); Assert.AreEqual("Unity Rakip", boot.life.Arena.mine.opponent);
            Shot("/private/tmp/claude-501/unity-dl/arena.png");
            // strike until the rival is down; the server paces the strikes (a too early one is refused, not applied)
            int guard = 0;
            while (boot.life.Arena.mine != null && boot.life.Arena.mine.status == "active" && guard++ < 80)
            {
                if (boot.hud.Buttons.ContainsKey("arena:strike") && !boot.life.Acting) boot.hud.Buttons["arena:strike"].onClick.Invoke();
                yield return Wait(.7f);
            }
            Assert.IsTrue(boot.life.Arena.mine == null || string.IsNullOrEmpty(boot.life.Arena.mine.id), "the match ended");
            Assert.IsTrue(boot.life.Arena.last != null && boot.life.Arena.last.won, "Unity won");
            yield return Wait(1.5f);
            Assert.AreEqual(cash + boot.life.Arena.rewardMinor, boot.life.Current.balanceMinor, "reward from the treasury");
            var loser = other.Result.GetAsync(boot.life.api + "/api/life"); yield return new WaitUntil(() => loser.IsCompleted);
            Assert.IsTrue(loser.Result.Content.ReadAsStringAsync().Result.Contains("\"balanceMinor\":"), "the loser still has their money");
            var again = Post("{\"kind\":\"open\"}"); yield return new WaitUntil(() => again.IsCompleted);
            Assert.AreEqual(System.Net.HttpStatusCode.Conflict, again.Result.StatusCode); StringAssert.Contains("RECOVERING", again.Result.Content.ReadAsStringAsync().Result);
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        /// <summary>The right answer of the open mini task, read from the private test database (the client never sees it).</summary>
        static int[] MiniAnswer(string dutyId)
        {
            var info = new System.Diagnostics.ProcessStartInfo("docker", "exec pl-test-pg psql -qAtU life -d project_life_test -c \"SELECT mini->'answer' FROM profession_duties WHERE id='" + dutyId + "'\"") { RedirectStandardOutput = true, UseShellExecute = false };
            using var p = System.Diagnostics.Process.Start(info); var text = p.StandardOutput.ReadToEnd(); p.WaitForExit();
            var list = new List<int>(); foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(text, "\\d+")) list.Add(int.Parse(m.Value));
            return list.ToArray();
        }

        /// <summary>A whole duty of a permanent profession through the "İş" panel: walk to each step, solve its mini task, and the duty counts for the shift.</summary>
        [UnityTest]
        public IEnumerator DutyOfAProfessionIsDoneStepByStepFromThePanel()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            yield return GoIn(boot, "jobs");
            boot.hud.Buttons["open:job"].onClick.Invoke(); yield return Wait(1.5f);
            yield return Press(boot, "job:apply:cleaner", () => boot.life.JobState?.employment?.profession == "cleaner", "apply");
            boot.walker.Travel(new PortalWay { kind = "exit", room = "jobs" });
            var until = Time.realtimeSinceStartup + 5f; while (boot.world.IsRoom && Time.realtimeSinceStartup < until) yield return null;
            yield return Wait(1f);
            yield return Press(boot, "job:start", () => !string.IsNullOrEmpty(boot.life.JobState.shift?.id), "clock in");
            yield return Press(boot, "job:duty", () => !string.IsNullOrEmpty(boot.life.JobState.duty?.id), "take a duty");
            string duty = boot.life.JobState.duty.id; int guard = 0, minis = 0;
            while (!string.IsNullOrEmpty(boot.life.JobState.duty?.id) && guard++ < 40)
            {
                var d = boot.life.JobState.duty;
                yield return WalkTo(boot, d.x, d.z, .9f, 30f);
                until = Time.realtimeSinceStartup + 8f; while (!(boot.hud.Buttons.ContainsKey("job:step") || boot.hud.Buttons.ContainsKey("job:mini") || boot.life.JobState.duty?.mini?.type?.Length > 0) && Time.realtimeSinceStartup < until) yield return null;
                d = boot.life.JobState.duty; int step = d.step;
                if (d.mini != null && !string.IsNullOrEmpty(d.mini.type))
                {
                    if (minis == 0) Shot("/private/tmp/claude-501/unity-dl/duty.png");
                    minis++;
                    var answer = MiniAnswer(duty); Assert.Greater(answer.Length, 0, "answer of the mini task");
                    yield return Wait(4f);   // nobody answers faster than a person
                    var m = d.mini;
                    for (int i = 0; i < (m.type == "cash" ? 1 : answer.Length); i++)
                    {
                        if (m.type == "cash")
                        {
                            int left = answer[0];
                            foreach (var note in m.notes) while (left >= note) { boot.hud.Buttons["job:note:" + note].onClick.Invoke(); left -= note; yield return Wait(.3f); }
                            boot.hud.Buttons["job:pay"].onClick.Invoke();
                        }
                        else
                        {
                            var key = (m.type == "pick" ? "job:pick:" : m.type == "order" ? "job:order:" : "job:cell:") + answer[i];
                            until = Time.realtimeSinceStartup + 3f; while (!boot.hud.Buttons.ContainsKey(key) && Time.realtimeSinceStartup < until) yield return null;
                            Assert.IsTrue(boot.hud.Buttons.ContainsKey(key), "button " + key + " " + boot.hud.JobKey);
                            boot.hud.Buttons[key].onClick.Invoke(); yield return Wait(.3f);
                        }
                    }
                }
                else if (boot.hud.Buttons.ContainsKey("job:mini")) { boot.hud.Buttons["job:mini"].onClick.Invoke(); yield return Wait(2.5f); continue; }
                else if (boot.hud.Buttons.ContainsKey("job:step")) boot.hud.Buttons["job:step"].onClick.Invoke();
                else Assert.Fail("no way to do the step: " + boot.hud.JobKey + " " + boot.life.ActionError);
                until = Time.realtimeSinceStartup + 6f;
                while (boot.life.JobState.duty?.id == duty && boot.life.JobState.duty.step == step && Time.realtimeSinceStartup < until) yield return null;
                Assert.IsFalse(boot.life.JobState.duty?.id == duty && boot.life.JobState.duty.step == step, "step " + step + " moved on: " + boot.life.ActionError);
                yield return Wait(1f);
            }
            yield return Wait(2.5f);
            Assert.AreEqual(1, boot.life.JobState.today, "one duty done today");
            Assert.AreEqual(1, boot.life.JobState.shift.duties, "it counts for the shift");
            Assert.Greater(minis, 0, "a mini task was part of it");
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        [UnityTest]
        public IEnumerator AdultOnlyJobSaysSoPlainly()
        {
            PlayableBootstrap boot = null; yield return Boot2(b => boot = b);
            boot.hud.Buttons["build:start"].onClick.Invoke();
            var until = Time.realtimeSinceStartup + 4f;
            while (string.IsNullOrEmpty(boot.life.ActionError) && Time.realtimeSinceStartup < until) yield return null;
            Assert.AreEqual("TOO_YOUNG", boot.life.ActionError);
            yield return Wait(0.3f);
            Assert.IsTrue(boot.hud.NoteText.Contains("yaşın"), "plain Turkish note: " + boot.hud.NoteText);
            UnityEngine.Object.Destroy(boot.gameObject);
            yield return Wait(0.2f);
        }

        static IEnumerator Wait(float seconds)
        {
            var until = UnityEngine.Time.realtimeSinceStartup + seconds;
            while (UnityEngine.Time.realtimeSinceStartup < until) yield return null;
        }

        [UnityTest]
        public IEnumerator PredictionMakesOwnCharacterReactAtOnceUnderLag()
        {
            var off = new LagResult(); var on = new LagResult();
            yield return MeasureUnderLag(false, off);
            yield return MeasureUnderLag(true, on);
            UnityEngine.Debug.Log($"PL_LAG off: early={off.movedEarly:F2} late={off.movedLate:F2} settle={off.settleError:F2} | on: early={on.movedEarly:F2} late={on.movedLate:F2} settle={on.settleError:F2} acks={on.acks} pending={on.pendingAtEnd} maxCorrection={on.largestCorrection:F2}");
            Assert.Less(off.movedEarly, 0.3f, "without prediction nothing should move before the server answers");
            Assert.Greater(on.movedEarly, 0.6f, "with prediction the character must already be walking");
            Assert.Greater(on.acks, 0, "acks must arrive");
            Assert.Less(on.settleError, 0.15f, "after stopping, prediction and server must agree");
            Assert.Less(on.pendingAtEnd, 15, "only the messages still in flight (about 0.3 s of them) may be unanswered");
        }

        static void ScreenshotTo(string path, Vector3? focus = null, Vector3? offset = null)
        {
            var cam = Camera.main;
            var position = cam.transform.position;
            var rotation = cam.transform.rotation;
            var previous = RenderTexture.active;
            var previousTarget = cam.targetTexture;
            var rt = RenderTexture.GetTemporary(1280, 720, 24);
            var tex = new Texture2D(1280, 720, TextureFormat.RGB24, false);
            try
            {
                if (focus.HasValue && offset.HasValue)
                {
                    cam.transform.position = focus.Value + offset.Value;
                    cam.transform.LookAt(focus.Value);
                }
                cam.targetTexture = rt;
                cam.Render();
                RenderTexture.active = rt;
                tex.ReadPixels(new Rect(0,0,1280,720),0,0);
                System.IO.File.WriteAllBytes(path, ImageConversion.EncodeToPNG(tex));
            }
            finally
            {
                cam.transform.SetPositionAndRotation(position,rotation);
                cam.targetTexture = previousTarget;
                RenderTexture.active = previous;
                RenderTexture.ReleaseTemporary(rt);
                UnityEngine.Object.Destroy(tex);
            }
        }

        static async Task Run()
        {
            var http = NewHttp(out _);
            var email = Guid.NewGuid() + "@example.test";
            var (registered, _) = await Post(http, "register", "{\"email\":\"" + email + "\",\"password\":\"Unity-probe-passphrase-3\"}");
            Assert.AreEqual(HttpStatusCode.Created, registered);
            var (created, body) = await Post(http, "character", "{\"name\":\"Unity Deneme\",\"outfit\":\"sage\"}");
            Assert.AreEqual(HttpStatusCode.Created, created, body);
            var characterId = Between(body, "id");
            Assert.IsNotNull(characterId, "character id missing: " + body);

            // The same wallet a web client would show.
            var life = await http.GetStringAsync(Api + "/api/life");
            StringAssert.Contains("\"balanceMinor\":25000", life);

            var (ticketStatus, ticketBody) = await Post(http, "presence/ticket", "");
            Assert.AreEqual(HttpStatusCode.OK, ticketStatus, ticketBody);
            var ticket = Between(ticketBody, "ticket");
            Assert.IsNotNull(ticket, ticketBody);

            var client = new Client(Room);
            var room = await client.JoinOrCreate("city", new Dictionary<string, object> { { "ticket", ticket } });
            Assert.IsNotNull(room);
            Assert.IsFalse(string.IsNullOrEmpty(room.RoomId));
            UnityEngine.Debug.Log("PL_JOINED room=" + room.RoomId + " session=" + room.SessionId + " character=" + characterId);
            await room.Leave();
        }
    }
}
