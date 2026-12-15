using System;
using System.Net.Http;
using System.Threading.Tasks;
using Colyseus;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>Keeps the wallet and the nine needs up to date: read from GET /api/life at start, every few seconds and whenever the room says "needs". Read-only; all changes happen on the server.</summary>
    public class LifeClient : MonoBehaviour
    {
        public HttpClient http; public string api; public Room<CityState> room;
        public float pollSeconds = 15f;
        public LifeSummary Current { get; private set; }
        public int Refreshes { get; private set; }
        public string Error { get; private set; }
        float next; bool busy, dirty = true, subscribed;

        async Task Refresh()
        {
            if (busy) return;
            busy = true;
            try
            {
                var json = await http.GetStringAsync(api + "/api/life");
                Current = JsonUtility.FromJson<LifeSummary>(json); Refreshes++; Error = null;
            }
            catch (Exception e) { Error = e.Message; }
            finally { busy = false; }
        }

        void Update()
        {
            if (http == null) return;
            if (!subscribed && room != null) { subscribed = true; room.OnMessage<object>("needs", _ => dirty = true); }
            if (dirty || Time.realtimeSinceStartup >= next) { dirty = false; next = Time.realtimeSinceStartup + pollSeconds; _ = Refresh(); }
        }

        public void RefreshSoon() => dirty = true;
    }
}
