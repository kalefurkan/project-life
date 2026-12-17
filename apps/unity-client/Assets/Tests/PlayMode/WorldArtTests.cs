using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;

namespace ProjectLife.Net.Tests
{
    /// <summary>The approved set against the exported world; needs no server. With PL_SHOTS set it also saves pictures to judge by eye.</summary>
    public class WorldArtTests
    {
        [Serializable] class Place { public double x, z; }
        [Serializable] class Moment { public double time, alpha; public Place[] places; }
        [Serializable] class Trace { public string id; public Moment[] moments; }
        [Serializable] class Traces { public Trace[] traces; }

        static string World => Path.Combine(Application.streamingAssetsPath, "World");
        static WorldHood Hood(string id) => JsonUtility.FromJson<WorldHood>(File.ReadAllText(Path.Combine(World, "hoods", id + ".json")));
        static bool Exists(string art) => Resources.Load<GameObject>((art.StartsWith("vh_") ? "Vehicles/" : "WorldArt/") + art) != null;

        [Test]
        public void EveryNamedModelIsInTheProject()
        {
            var missing = new SortedSet<string>(); var boxes = new SortedDictionary<string, int>();
            foreach (var file in Directory.GetFiles(Path.Combine(World, "hoods"), "*.json"))
            {
                var hood = JsonUtility.FromJson<WorldHood>(File.ReadAllText(file));
                foreach (var c in hood.chunks)
                {
                    foreach (var d in c.decor) if (!Exists(d.art)) missing.Add(d.art);
                    foreach (var i in c.items) if (i.h > 0.01f && i.id != "district:building:market" && i.id != "district:building:site" && !Exists(i.art)) { boxes.TryGetValue(i.kind, out var n); boxes[i.kind] = n + 1; }
                }
                foreach (var car in hood.traffic.cars) if (!Exists("vh_" + car.kind)) missing.Add("vh_" + car.kind);
            }
            foreach (var file in Directory.GetFiles(Path.Combine(World, "rooms"), "*.json"))
            {
                var room = JsonUtility.FromJson<WorldRoom>(File.ReadAllText(file));
                foreach (var s in room.solids) if (!string.IsNullOrEmpty(s.art) && !Exists(s.art)) missing.Add(s.art);
                foreach (var e in room.extra) if (!Exists(e.art)) missing.Add(e.art);
            }
            Debug.Log("PL_BOXES " + string.Join(" ", boxes.Select(b => b.Key + ":" + b.Value)));
            Assert.IsEmpty(missing, "models named by the export but not in Resources");
            Assert.IsFalse(boxes.ContainsKey("building"), "every building of the centre has its approved model");
        }

        [Test]
        public void TrafficFollowsTheSharedRules()
        {
            var traces = JsonUtility.FromJson<Traces>(File.ReadAllText(Path.Combine(Application.dataPath, "Tests/PlayMode/traffic-trace.json")));
            Assert.AreEqual(4, traces.traces.Length);
            foreach (var trace in traces.traces)
            {
                var sim = new TrafficSim(Hood(trace.id).traffic);
                foreach (var m in trace.moments)
                {
                    sim.RunTo(m.time);
                    for (int i = 0; i < m.places.Length; i++)
                    {
                        Assert.AreEqual(m.places[i].x, sim.current[i].x, .01, $"{trace.id} t={m.time} car {i} x");
                        Assert.AreEqual(m.places[i].z, sim.current[i].z, .01, $"{trace.id} t={m.time} car {i} z");
                    }
                }
            }
        }

        [Test]
        public void ModelsStandUpright()
        {
            foreach (var (id, height) in new[] { ("sf_lamp", 3.75f), ("nt_poplar", 5.17f), ("rd_straight", .22f), ("in_kitchen_a", 0f), ("wk_shelf", 0f), ("cb_bank", 0f), ("wk_conveyor", 0f) })
            {
                var model = WorldArt.Create(id, null); model.transform.SetPositionAndRotation(Vector3.zero, Quaternion.Euler(0, 90, 0));
                var bounds = model.GetComponentsInChildren<Renderer>().Select(r => r.bounds).Aggregate((a, b) => { a.Encapsulate(b); return a; });
                Assert.AreEqual(height > 0 ? height : WorldArt.Size(id).h, bounds.size.y, .03f, id);
                Assert.AreEqual(0, bounds.min.y, .03f, id + " stands on the ground");
                UnityEngine.Object.DestroyImmediate(model);
            }
        }

        [UnityTest]
        public IEnumerator StreetsRoomsAndTrafficAreDrawn()
        {
            var go = new GameObject("W"); var world = go.AddComponent<WorldImporter>();
            var light = new GameObject("Sun").AddComponent<Light>(); light.type = LightType.Directional; light.intensity = 1.2f; light.shadows = LightShadows.Soft; light.transform.rotation = Quaternion.Euler(50, -30, 0);
            var ground = GameObject.CreatePrimitive(PrimitiveType.Plane); ground.transform.localScale = new Vector3(20, 1, 20); ground.transform.position = Vector3.down * .03f;
            ground.GetComponent<Renderer>().material.color = new Color(.56f, .62f, .4f);
            var traffic = go.AddComponent<TrafficView>(); traffic.world = world;
            var cam = new GameObject("Cam").AddComponent<Camera>(); cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = new Color(.75f, .84f, .88f);
            foreach (var (id, x, z, height) in new[] { ("district", -2.0, 0.0, 26f), ("district", 27.0, 22.0, 30f), ("n_liman", 0.0, 4.0, 34f), ("n_yesilvadi", 0.0, 0.0, 30f), ("n_kuleler", 0.0, 0.0, 34f), ("district", -24.0, -41.0, 22f), ("n_hangar", 20.0, 0.0, 30f) })
            {
                if (world.HoodId != id) world.LoadHood(id);
                world.LoadAround(x, z, 2); yield return null; yield return null;
                Assert.Greater(traffic.CarCount, 3, id);
                cam.transform.position = Coordinates.ToUnity(x, z) + new Vector3(0, height, -height); cam.transform.LookAt(Coordinates.ToUnity(x, z));
                Save(cam, $"hood-{id}-{x}-{z}");
            }
            var spins = Enumerable.Range(0, traffic.CarCount).Select(i => traffic.Car(i).GetComponent<WheelSpin>()).ToArray();
            yield return new WaitForSeconds(2.5f);
            Debug.Log("PL_WHEEL turned=" + string.Join(" ", spins.Select(s => s.Turned.ToString("F0"))));
            Assert.Greater(spins.Max(s => s.Turned), 300f, "wheels roll forward while a car drives");
            foreach (var room in new[] { "market", "barber", "office", "school", "lodging", "villa", "w_hospital", "w_rail", "w_farm", "w_site", "w_garage", "w_restaurant", "w_bank" })
            {
                world.LoadRoom(room); yield return null; yield return null;
                Assert.AreEqual(0, traffic.CarCount, "no traffic inside a room");
                cam.transform.position = new Vector3(0, 9, 9.5f); cam.transform.LookAt(new Vector3(0, 0, .4f));
                Save(cam, "room-" + room);
            }
            foreach (var o in new[] { go, light.gameObject, ground, cam.gameObject }) UnityEngine.Object.Destroy(o);
            yield return null;
        }

        class Canned : System.Net.Http.HttpMessageHandler
        {
            public string body = "[]"; public int calls;
            protected override System.Threading.Tasks.Task<System.Net.Http.HttpResponseMessage> SendAsync(System.Net.Http.HttpRequestMessage request, System.Threading.CancellationToken token)
            { calls++; return System.Threading.Tasks.Task.FromResult(new System.Net.Http.HttpResponseMessage { Content = new System.Net.Http.StringContent(body) }); }
        }

        /// <summary>Plots of a growth area show their stage: equipment while a project runs, the building once handed over, nothing on an empty plot.</summary>
        [UnityTest]
        public IEnumerator PlotsShowTheirBuildStage()
        {
            var go = new GameObject("W"); var world = go.AddComponent<WorldImporter>(); world.LoadHood("g_fidanlik");
            var lots = world.Hood.chunks.SelectMany(c => c.items ?? new WorldItem[0]).Where(i => !string.IsNullOrEmpty(i.plot)).ToList();
            Assert.GreaterOrEqual(lots.Count, 10, "lots carry the server plot id");
            Assert.AreEqual("g_fidanlik:land:" + 1, lots.Select(l => l.plot).First(p => p.EndsWith(":1")));
            var canned = new Canned(); var view = go.AddComponent<PlotView>(); view.world = world; view.http = new System.Net.Http.HttpClient(canned); view.api = "http://x"; view.pollSeconds = .2f;
            string Json(int stage, string status, string type) => "[{\"id\":\"g_fidanlik:land:1\",\"n\":1,\"stage\":1,\"buildType\":null,\"status\":\"empty\"},{\"id\":\"g_fidanlik:land:2\",\"n\":2,\"stage\":" + stage + ",\"buildType\":\"" + type + "\",\"status\":\"" + status + "\"}]";
            canned.body = Json(1, "empty", "house"); yield return Wait(.6f);
            Assert.Greater(view.Fetches, 0, view.Error); Assert.AreEqual(2, view.Plots.Count); Assert.AreEqual(0, view.Drawn, "empty plots stay flat");
            canned.body = Json(8, "active", "house"); yield return Wait(.6f);
            var names = go.transform.Cast<Transform>().Where(t => t.name.StartsWith("Plot ")).SelectMany(t => t.Cast<Transform>()).Select(t => t.name).ToList();
            CollectionAssert.IsSubsetOf(new[] { "wk_materials", "wk_mixer", "wk_formwork", "wk_crane", "wk_wall" }, names); CollectionAssert.DoesNotContain(names, "wk_excavator");
            canned.body = Json(14, "built", "house"); yield return Wait(.6f);
            names = go.transform.Cast<Transform>().Where(t => t.name.StartsWith("Plot ")).SelectMany(t => t.Cast<Transform>()).Select(t => t.name).ToList();
            CollectionAssert.AreEqual(new[] { "house" }, names);
            var built = go.transform.Find("Plot 2/house"); Assert.IsNotNull(built); Assert.Greater(built.localScale.y, .1f);
            var shot = Environment.GetEnvironmentVariable("PL_SHOTS");
            if (!string.IsNullOrEmpty(shot))
            {
                var cam = new GameObject("cam").AddComponent<Camera>(); var plot = lots.First(l => l.plot.EndsWith(":2"));
                world.LoadAround(plot.x, plot.z, 1); yield return null;
                var c = Coordinates.ToUnity(plot.x, plot.z); cam.transform.position = c + new Vector3(-14, 16, -22); cam.transform.LookAt(c + Vector3.up * 3);
                var sun = new GameObject("sun").AddComponent<Light>(); sun.type = LightType.Directional; sun.transform.rotation = Quaternion.Euler(50, -30, 0);
                canned.body = Json(9, "active", "house"); yield return Wait(.6f); Save(cam, "plot-active");
                canned.body = Json(14, "built", "house"); yield return Wait(.6f); Save(cam, "plot-built");
                UnityEngine.Object.Destroy(cam.gameObject); UnityEngine.Object.Destroy(sun.gameObject);
            }
            UnityEngine.Object.Destroy(go);
        }

        [Test]
        public void HousesShowHowFarTheyAreDeveloped()
        {
            Assert.AreEqual("ev_home_basic", PlotView.BuiltArt("house", 0));
            Assert.AreEqual("ev_home_renewed", PlotView.BuiltArt("house", 1));
            Assert.AreEqual("ev_home_renewed", PlotView.BuiltArt("house", 2));
            Assert.AreEqual("ev_home_finished", PlotView.BuiltArt("house", 3));
            Assert.AreEqual("cb_k_villa", PlotView.BuiltArt("villa", 3), "other types keep their model");
            Assert.IsNull(PlotView.BuiltArt("land", 0));
            foreach (var id in new[] { "ev_home_basic", "ev_home_renewed", "ev_home_finished" }) Assert.IsNotNull(WorldArt.Size(id), id);
        }

        static IEnumerator Wait(float seconds) { var end = Time.realtimeSinceStartup + seconds; while (Time.realtimeSinceStartup < end) yield return null; }

        /// <summary>The landmarks that used to stand as boxes: each exists, fits its footprint and is drawn (pictures with PL_SHOTS).</summary>
        [UnityTest]
        public IEnumerator LandmarksAreModelsNotBoxes()
        {
            var sizes = new (string kind, float w, float d, float h)[] { ("station", 3.6f, 2.4f, 3.4f), ("sunbed", 1.8f, 1.2f, 2.4f), ("yacht", 2.6f, 5, 8), ("fountain", 3.4f, 3.4f, 4.6f),
                ("windmill", 2, 2, 16), ("quaycrane", 7, 3, 16), ("ferris", 9, 3, 13), ("carousel", 4.6f, 4.6f, 4), ("watertower", 4, 4, 9), ("lighthouse", 5, 5, 17),
                ("gantry", 9, 3, 14), ("monument", 3.4f, 3.4f, 4.6f), ("signalbox", 4, 4, 6), ("solar", 12, 5, 1.6f), ("trainstop", 14, 1.2f, 2.6f) };
            var cam = new GameObject("cam").AddComponent<Camera>(); cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = WorldArt.Hex("cfe0d0"); cam.fieldOfView = 35;
            var light = new GameObject("sun").AddComponent<Light>(); light.type = LightType.Directional; light.transform.rotation = Quaternion.Euler(50, -30, 0); light.intensity = 1.2f;
            RenderSettings.ambientLight = WorldArt.Hex("aab6b0");
            var root = new GameObject("lineup");
            foreach (var group in new[] { sizes.Take(8).ToArray(), sizes.Skip(8).ToArray() })
            {
                float x = 0; var all = new List<GameObject>();
                foreach (var (kind, w, d, h) in group)
                {
                    var size = WorldArt.Size("cb_k_" + kind); Assert.IsNotNull(size, kind + " has no model");
                    var model = WorldArt.Create("cb_k_" + kind, root.transform); Assert.IsNotNull(model, kind);
                    model.transform.position = new Vector3(x + w / 2, 0, 0); model.transform.localScale = new Vector3(w / size.w, h / size.h, d / size.d); all.Add(model);
                    Assert.Greater(model.GetComponentsInChildren<MeshFilter>().Sum(m => m.sharedMesh.vertexCount), 40, kind + " is no box");
                    x += w + 4;
                }
                cam.transform.position = new Vector3(x * .5f, x * .28f + 8, -x * .55f - 10); cam.transform.LookAt(new Vector3(x * .5f, 3, 0));
                yield return null; Save(cam, "landmarks-" + (group[0].kind == "station" ? "a" : "b"));
                foreach (var m in all) UnityEngine.Object.Destroy(m); yield return null;
            }
            foreach (var o in new[] { root, light.gameObject, cam.gameObject }) UnityEngine.Object.Destroy(o);
        }

        [UnityTest]
        public IEnumerator HarbourAirportMineAndDamAreModelsNotBoxes()
        {
            var groups = new (string name, (string kind, float w, float d, float h)[] items)[] {
                ("small", new[] { ("airliner", 13f, 12f, 4.6f), ("propplane", 7f, 7f, 2.6f), ("helicopter", 6f, 3f, 3f), ("baggage", 4.2f, 1.4f, 1.2f), ("controltower", 5f, 5f, 17f), ("hangarhall", 13f, 10f, 8f) }),
                ("works", new[] { ("headframe", 4f, 4f, 12f), ("conveyor", 7f, 1.6f, 3.4f), ("spoil", 9.6f, 7.8f, 4.5f), ("plates", 3f, 1.6f, 1f), ("nets", 4f, 1.6f, 1.4f), ("pen", 6f, 3.6f, 1f), ("substation", 14f, 6f, 4f), ("powerhouse", 16f, 6f, 5f) }),
                ("ships", new[] { ("tanker", 22f, 7f, 6f), ("cargoship", 40f, 8f, 9f), ("hull", 24f, 7f, 8f) }),
                ("dam", new[] { ("damwall", 91f, 5f, 7.5f) }),
                ("stadium", new[] { ("stadium", 35.8f, 30.8f, 9f), ("platform", 60f, 4f, .4f) }) };
            var cam = new GameObject("cam").AddComponent<Camera>(); cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = WorldArt.Hex("cfe0d0"); cam.fieldOfView = 35;
            var light = new GameObject("sun").AddComponent<Light>(); light.type = LightType.Directional; light.transform.rotation = Quaternion.Euler(50, -30, 0); light.intensity = 1.2f;
            RenderSettings.ambientLight = WorldArt.Hex("aab6b0");
            var root = new GameObject("lineup");
            foreach (var (name, items) in groups)
            {
                float x = 0; var all = new List<GameObject>();
                foreach (var (kind, w, d, h) in items)
                {
                    var size = WorldArt.Size("cb_k_" + kind); Assert.IsNotNull(size, kind + " has no model");
                    var model = WorldArt.Create("cb_k_" + kind, root.transform); Assert.IsNotNull(model, kind);
                    model.transform.position = new Vector3(x + w / 2, 0, 0); model.transform.localScale = new Vector3(w / size.w, h / size.h, d / size.d); all.Add(model);
                    Assert.Greater(model.GetComponentsInChildren<MeshFilter>().Sum(m => m.sharedMesh.vertexCount), 40, kind + " is no box");
                    x += w + 3;
                }
                cam.transform.position = new Vector3(x * .5f, x * .3f + 8, -x * .6f - 10); cam.transform.LookAt(new Vector3(x * .5f, 2, 0));
                yield return null; Save(cam, "more-" + name);
                foreach (var m in all) UnityEngine.Object.Destroy(m); yield return null;
            }
            foreach (var o in new[] { root, light.gameObject, cam.gameObject }) UnityEngine.Object.Destroy(o);
        }

        public static void Save(Camera cam, string name)
        {
            var folder = Environment.GetEnvironmentVariable("PL_SHOTS");
            if (string.IsNullOrEmpty(folder)) return;
            var rt = new RenderTexture(1280, 800, 24) { antiAliasing = 4 }; cam.targetTexture = rt; cam.Render();
            RenderTexture.active = rt; var t = new Texture2D(1280, 800, TextureFormat.RGB24, false); t.ReadPixels(new Rect(0, 0, 1280, 800), 0, 0); t.Apply();
            cam.targetTexture = null; RenderTexture.active = null;
            File.WriteAllBytes(Path.Combine(folder, name + ".jpg"), t.EncodeToJPG(85)); UnityEngine.Object.Destroy(rt); UnityEngine.Object.Destroy(t);
        }
    }
}
