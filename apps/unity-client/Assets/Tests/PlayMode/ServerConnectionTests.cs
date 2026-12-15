using System;
using System.Collections;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using Colyseus;
using NUnit.Framework;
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
