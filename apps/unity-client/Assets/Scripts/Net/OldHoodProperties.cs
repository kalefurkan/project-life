using System;
using System.Collections.Generic;
using System.Net.Http;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// The properties of an old neighbourhood are standing buildings: the exporter tags the matching building of each property type with
    /// the server's property id. This reads what the server says about them (GET /api/property?hood=, owner and development) and lets the
    /// building show it: each development level adds a storey's worth of height. The server decides; this only draws.
    /// </summary>
    public class OldHoodProperties : MonoBehaviour
    {
        [Serializable] public class Project { public int targetLevel, contributors; public long requiredMinor, fundedMinor; }
        [Serializable] public class Entry { public string id, type, owner; public int development; public bool mine, cityOwned; public long valueMinor, saleMinor; public Project upgrade; }
        [Serializable] class Reply { public Entry[] hood; }
        class Mark : MonoBehaviour { public Vector3 baseScale; public int level = -1; }

        public WorldImporter world; public HttpClient http; public string api; public float pollSeconds = 8f;
        public readonly Dictionary<string, Entry> Known = new();
        public string Error { get; private set; }
        public int Fetches { get; private set; }
        public const float StoreyShare = .12f;

        string fetchedHood; float next; bool busy;

        /// <summary>Height factor of a developed building: every level is a bit more storeys.</summary>
        public static float HeightOf(int development) => 1f + StoreyShare * Mathf.Max(0, development);

        void Update()
        {
            if (http == null || world == null || world.Hood == null || world.IsRoom || world.HoodId == null) { fetchedHood = null; return; }
            if (world.HoodId != fetchedHood) { fetchedHood = world.HoodId; Known.Clear(); next = 0; }
            if (!busy && Time.realtimeSinceStartup >= next) { next = Time.realtimeSinceStartup + pollSeconds; _ = Fetch(world.HoodId); }
            Apply();
        }

        async System.Threading.Tasks.Task Fetch(string hood)
        {
            busy = true;
            try
            {
                var reply = JsonUtility.FromJson<Reply>(await http.GetStringAsync(api + "/api/property?hood=" + hood));
                if (hood != fetchedHood) return;
                Known.Clear(); foreach (var e in reply?.hood ?? new Entry[0]) Known[e.id] = e;
                Fetches++; Error = null;
            }
            catch (Exception e) { Error = e.Message; }
            finally { busy = false; }
        }

        void Apply()
        {
            foreach (var ch in world.Hood.chunks)
            {
                if (ch.items == null || !world.LiveChunks.TryGetValue(ch.id, out var live) || live == null) continue;
                foreach (var it in ch.items)
                {
                    if (string.IsNullOrEmpty(it.property) || !Known.TryGetValue(it.property, out var entry)) continue;
                    var t = live.transform.Find(it.id); if (t == null) continue;
                    var mark = t.GetComponent<Mark>() ?? t.gameObject.AddComponent<Mark>();
                    if (mark.level < 0) mark.baseScale = t.localScale;
                    if (mark.level == entry.development) continue;
                    mark.level = entry.development;
                    t.localScale = new Vector3(mark.baseScale.x, mark.baseScale.y * HeightOf(entry.development), mark.baseScale.z);
                }
            }
        }
    }
}
