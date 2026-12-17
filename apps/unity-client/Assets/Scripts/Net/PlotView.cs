using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class PlotStage { public string id, buildType, status; public int n, stage, design, development; }
    [Serializable] class PlotList { public PlotStage[] plots; }

    /// <summary>
    /// What stands on the building plots of a growth area, from GET /api/construction/plots (public, read only): site equipment
    /// that grows with the stage while the project runs, and the finished building once it is handed over. An empty plot stays
    /// the flat lot the world file draws. Nothing is decided here.
    /// </summary>
    public class PlotView : MonoBehaviour
    {
        public WorldImporter world; public HttpClient http; public string api;
        public IReadOnlyDictionary<string, PlotStage> Plots => plots;
        /// <summary>Models drawn on plots at the moment (for tests).</summary>
        public int Drawn { get; private set; }
        public int Fetches { get; private set; }
        public float pollSeconds = 6f;
        readonly Dictionary<string, PlotStage> plots = new();
        readonly Dictionary<string, GameObject> shown = new();
        readonly Dictionary<string, string> signature = new();
        string fetchedHood, error; float next; bool busy;

        /// <summary>Server stage number of the first heavy work; the equipment of each stage follows the order of the 14 stages.</summary>
        static readonly (int from, string art, float x, float z)[] Equipment = {
            (4, "wk_materials", 2.2f, .6f), (5, "wk_excavator", -1.6f, -1f), (6, "wk_mixer", 2.4f, 2.4f), (6, "wk_rebar", -1.4f, -2.8f),
            (7, "wk_formwork", -1.6f, -1f), (7, "wk_crane", 2.6f, -2.2f), (8, "wk_wall", -1.4f, 1.6f) };

        static readonly Dictionary<string, (string art, float height)> Built = new() {
            ["apartment"] = ("cb_k_flats", 12), ["house"] = ("cb_k_cottage", 6), ["villa"] = ("cb_k_villa", 7), ["residence"] = ("cb_k_flats", 10), ["office"] = ("cb_k_office", 12),
            ["shop"] = ("cb_k_shop", 5), ["market"] = ("cb_k_shop", 6), ["restaurant"] = ("cb_k_shop", 5), ["depot"] = ("cb_k_warehouse", 7), ["factory"] = ("cb_k_works", 8),
            ["hotel"] = ("cb_k_hotel", 14), ["business_center"] = ("cb_k_office", 14) };

        void Update()
        {
            if (http == null || world == null || world.Hood == null || world.IsRoom || world.HoodId == null || !world.HoodId.StartsWith("g_")) { Clear(); return; }
            string hood = world.HoodId;
            if (hood != fetchedHood) { Clear(); fetchedHood = hood; next = 0; }
            if (!busy && Time.realtimeSinceStartup >= next) { next = Time.realtimeSinceStartup + pollSeconds; _ = Fetch(hood); }
            Draw();
        }

        void Clear()
        {
            foreach (var go in shown.Values) if (go != null) Destroy(go);
            shown.Clear(); signature.Clear(); plots.Clear(); fetchedHood = null; Drawn = 0;
        }
        void OnDestroy() => Clear();

        async System.Threading.Tasks.Task Fetch(string hood)
        {
            busy = true;
            try
            {
                var json = await http.GetStringAsync(api + "/api/construction/plots?hood=" + hood);
                if (hood != fetchedHood) return;
                var list = JsonUtility.FromJson<PlotList>("{\"plots\":" + json + "}");
                plots.Clear(); foreach (var p in list.plots) plots[p.id] = p;
                Fetches++; error = null;
            }
            catch (Exception e) { error = e.Message; }
            finally { busy = false; }
        }
        public string Error => error;

        void Draw()
        {
            if (plots.Count == 0) return;
            foreach (var chunk in world.Hood.chunks)
            {
                if (chunk.items == null) continue;
                foreach (var lot in chunk.items)
                {
                    if (string.IsNullOrEmpty(lot.plot) || !plots.TryGetValue(lot.plot, out var plot)) continue;
                    var sig = plot.status + ":" + plot.stage + ":" + plot.buildType + ":" + plot.development;
                    if (signature.TryGetValue(lot.plot, out var old) && old == sig) continue;
                    signature[lot.plot] = sig;
                    if (shown.TryGetValue(lot.plot, out var previous) && previous != null) Destroy(previous);
                    shown[lot.plot] = Make(lot, plot);
                }
            }
            int count = 0; foreach (var go in shown.Values) if (go != null) count += go.transform.childCount; Drawn = count;
        }

        /// <summary>The model of a finished building. A house shows how far its owner developed it: as built (0), renewed (1 and 2), finished (3).</summary>
        public static string BuiltArt(string type, int development)
        {
            if (type == "house") return development >= 3 ? "ev_home_finished" : development >= 1 ? "ev_home_renewed" : "ev_home_basic";
            return Built.TryGetValue(type, out var kind) ? kind.art : null;
        }

        /// <summary>The model each built plot is drawn with right now (by plot number); for tests and tools.</summary>
        public readonly Dictionary<int, string> Arts = new();

        GameObject Make(WorldItem lot, PlotStage plot)
        {
            var root = new GameObject("Plot " + plot.n);
            root.transform.SetParent(transform, false);
            float y = world.HeightAt(lot.x, lot.z);
            if (plot.status == "built" && plot.buildType != null && Built.TryGetValue(plot.buildType, out var kind))
            {
                var art = BuiltArt(plot.buildType, plot.development); Arts[plot.n] = art;
                var size = WorldArt.Size(art); var model = size == null ? null : WorldArt.Create(art, root.transform);
                if (model != null)
                {
                    float w = lot.w - 3.6f, d = lot.d - 3.8f;
                    model.name = plot.buildType; model.transform.position = Coordinates.ToUnity(lot.x, lot.z - .3f, y);
                    model.transform.localScale = new Vector3(w / size.w, kind.height * (plot.buildType == "house" ? 1f : OldHoodProperties.HeightOf(plot.development)) / size.h, d / size.d);   // houses change model; other types gain storeys
                }
            }
            else if (plot.status == "active")
            {
                foreach (var (from, art, x, z) in Equipment)
                {
                    if (plot.stage < from) continue;
                    // Once the walls stand the crane, the wall and the material heap stay; the pit and formwork make room for them.
                    if (plot.stage > 5 && art == "wk_excavator") continue;
                    var model = WorldArt.Create(art, root.transform); if (model == null) continue;
                    model.name = art; model.transform.position = Coordinates.ToUnity(lot.x + x, lot.z + z, y);
                }
                // From the roof on, the shell of the future building rises on the plot.
                if (plot.stage >= 11 && plot.buildType != null && Built.TryGetValue(plot.buildType, out var shell))
                {
                    var size = WorldArt.Size(shell.art); var model = size == null ? null : WorldArt.Create(shell.art, root.transform);
                    if (model != null)
                    {
                        float rise = Mathf.Clamp01((plot.stage - 10) / 4f);
                        model.name = "shell"; model.transform.position = Coordinates.ToUnity(lot.x, lot.z - .3f, y);
                        model.transform.localScale = new Vector3((lot.w - 3.6f) / size.w, shell.height * (.3f + .7f * rise) / size.h, (lot.d - 3.8f) / size.d);
                    }
                }
            }
            return root;
        }
    }
}
