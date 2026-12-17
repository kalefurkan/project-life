using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using Colyseus;

namespace ProjectLife.Net
{
    /// <summary>Dev-only login against a LOCAL game server: registers a throw-away test account and joins the city room.</summary>
    public static class LocalLogin
    {
        public class Result { public string Email, Password; public string CharacterId; public Room<CityState> Room; public string Api; public HttpClient Http; }

        public static string Between(string text, string key)
        {
            int i = text.IndexOf("\"" + key + "\":\"", StringComparison.Ordinal);
            if (i < 0) return null;
            i += key.Length + 4;
            return text.Substring(i, text.IndexOf('"', i) - i);
        }

        /// <summary>A second, independent session of the same account (what the browser client is to the Unity one). Local servers only.</summary>
        public static async Task<HttpClient> SecondSession(string api, Result first)
        {
            if (new Uri(api).Host != "127.0.0.1" && new Uri(api).Host != "localhost") throw new InvalidOperationException("LocalLogin only talks to a local server.");
            var http = new HttpClient(new HttpClientHandler { CookieContainer = new CookieContainer(), UseCookies = true });
            http.DefaultRequestHeaders.Add("X-Life-Request", "1"); http.DefaultRequestHeaders.Add(ApiVersion.Header, ApiVersion.Current.ToString());
            var r = await http.PostAsync(api + "/api/login", new StringContent("{\"email\":\"" + first.Email + "\",\"password\":\"" + first.Password + "\"}", Encoding.UTF8, "application/json"));
            if (!r.IsSuccessStatusCode) throw new Exception("second login: " + await r.Content.ReadAsStringAsync());
            return http;
        }

        /// <summary>A different player (own account and character) for tests of things two people do together; local servers only, no room joined.</summary>
        public static async Task<HttpClient> OtherPlayer(string api, string name)
        {
            if (new Uri(api).Host != "127.0.0.1" && new Uri(api).Host != "localhost") throw new InvalidOperationException("LocalLogin only talks to a local server.");
            var http = new HttpClient(new HttpClientHandler { CookieContainer = new CookieContainer(), UseCookies = true });
            http.DefaultRequestHeaders.Add("X-Life-Request", "1"); http.DefaultRequestHeaders.Add(ApiVersion.Header, ApiVersion.Current.ToString());
            async Task<HttpResponseMessage> Post(string path, string json) => await http.PostAsync(api + "/api/" + path, new StringContent(json, Encoding.UTF8, "application/json"));
            var reg = await Post("register", "{\"email\":\"" + Guid.NewGuid() + "@example.test\",\"password\":\"" + Guid.NewGuid().ToString("N") + "-Aa1\"}");
            if (reg.StatusCode != HttpStatusCode.Created) throw new Exception("register: " + await reg.Content.ReadAsStringAsync());
            var ch = await Post("character", "{\"name\":\"" + name + "\",\"outfit\":\"sage\"}");
            if (ch.StatusCode != HttpStatusCode.Created) throw new Exception("character: " + await ch.Content.ReadAsStringAsync());
            await http.GetAsync(api + "/api/life");   // the life state exists from the first look
            return http;
        }

        public static async Task<Result> RegisterAndJoin(string api, string roomEndpoint, string name)
        {
            var uri = new Uri(api);
            if (uri.Host != "127.0.0.1" && uri.Host != "localhost") throw new InvalidOperationException("LocalLogin only talks to a local server.");
            var http = new HttpClient(new HttpClientHandler { CookieContainer = new CookieContainer(), UseCookies = true });
            http.DefaultRequestHeaders.Add("X-Life-Request", "1");
            http.DefaultRequestHeaders.Add(ApiVersion.Header, ApiVersion.Current.ToString());
            async Task<(HttpStatusCode, string)> Post(string path, string json)
            {
                var r = await http.PostAsync(api + "/api/" + path, string.IsNullOrEmpty(json) ? null : new StringContent(json, Encoding.UTF8, "application/json"));
                return (r.StatusCode, await r.Content.ReadAsStringAsync());
            }
            var email = Guid.NewGuid() + "@example.test";
            var password = Guid.NewGuid().ToString("N") + "-Aa1";
            var reg = await Post("register", "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}");
            if (reg.Item1 != HttpStatusCode.Created) throw new Exception("register: " + reg.Item2);
            var ch = await Post("character", "{\"name\":\"" + name + "\",\"outfit\":\"sage\"}");
            if (ch.Item1 != HttpStatusCode.Created) throw new Exception("character: " + ch.Item2);
            var ticket = await Post("presence/ticket", "");
            var room = await new Client(roomEndpoint).JoinOrCreate<CityState>("city", new Dictionary<string, object> { { "ticket", Between(ticket.Item2, "ticket") } });
            return new Result { Email = email, Password = password, CharacterId = Between(ch.Item2, "id"), Room = room, Api = api, Http = http };
        }
    }
}
