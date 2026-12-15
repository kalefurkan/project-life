using System;
using System.Collections;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using Colyseus;
using ProjectLife.Net;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;

namespace ProjectLife.Tests
{
    /// <summary>
    /// V2.1 prototype check: a Unity client signs in to the existing game server with the existing account system,
    /// loads the existing character, takes a room ticket and joins the existing Colyseus "city" room.
    /// Needs a running game server: PL_API (default http://127.0.0.1:4311) and PL_ROOM (default ws://127.0.0.1:4312).
    /// </summary>
    public class ServerConnectionTests
    {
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
            await Until(() => view.Bodies.Count, c => c >= 2, 8000);
            Assert.AreEqual(2, view.Bodies.Count, "view should show both characters");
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
            yield return null;
            ScreenshotTo("/private/tmp/claude-501/unity-dl/playable.png");
            UnityEngine.Object.Destroy(go);
        }

        static void ScreenshotTo(string path)
        {
            var cam = UnityEngine.Camera.main;
            var rt = new UnityEngine.RenderTexture(960, 540, 24); cam.targetTexture = rt; cam.Render(); cam.targetTexture = null;
            UnityEngine.RenderTexture.active = rt;
            var tex = new UnityEngine.Texture2D(960, 540, UnityEngine.TextureFormat.RGB24, false); tex.ReadPixels(new UnityEngine.Rect(0, 0, 960, 540), 0, 0);
            System.IO.File.WriteAllBytes(path, UnityEngine.ImageConversion.EncodeToPNG(tex));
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
