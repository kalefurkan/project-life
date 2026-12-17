using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class WorldItem { public string id, kind, name, art, plot, property; public float x, z, w, d, h; public int face, turn; }
    /// <summary>One thing on the street that is not a building: model id, place, turn in degrees (as in the web client), size factors.</summary>
    [Serializable] public class WorldDecor { public string art, text; public float x, z, turn, s, sx, sz; public int face, color; }
    [Serializable] public class WorldTree { public float x, z; }
    [Serializable] public class WorldChunk { public string id; public WorldItem[] items; public WorldTree[] trees; public WorldDecor[] decor; }
    [Serializable] public class WorldHood { public int schema; public string id, name, theme, ground; public float chunkSize; public bool sea; public TrafficPlan traffic; public Walker[] people; public HoodGate[] gates; public CourierStop[] courier; public SitePlan site; public WorldChunk[] chunks; }

    [Serializable] public class RoomPoint { public float x, z; }
    /// <summary>A stop of a street person: walk `path` (x,z,x,z…), then stay there (or inside a door) for `seconds`.</summary>
    [Serializable] public class WalkerStop { public string kind, pose; public float seconds; public float[] path; }
    [Serializable] public class Walker { public int look; public float speed, x, z; public WalkerStop[] stops; }
    /// <summary>Where a street crosses into the neighbourhood `to`.</summary>
    [Serializable] public class CourierStop { public string id, name; public float x, z; }
    [Serializable] public class SitePlan { public RoomPoint depot, staging; public float reach; }
    [Serializable] public class HoodGate { public string to; public float x, z; public int side; }
    [Serializable] public class RoomSolid { public float x, z, w, d; public string kind, art; public int turn, copies; }
    [Serializable] public class RoomProp { public string art; public float x, z; public int turn; }
    [Serializable] public class WorldRoom { public int schema; public string id, name, look; public bool outdoor, home; public RoomPoint edge, inside, spawn; public RoomSolid[] solids; public RoomProp[] extra; }

    /// <summary>
    /// V2.1 world importer: reads the JSON written by tools/world-exporter and builds only the chunks near a point
    /// (never the whole map at once). Every thing names its catalogue model (`art`); what the approved set does not have stays a box.
    /// Server coordinates are converted with <see cref="Coordinates"/>.
    /// </summary>
    public class WorldImporter : MonoBehaviour
    {
        public string worldFolder;                       // defaults to StreamingAssets/World
        public const float ChunkSize = 20f;
        readonly Dictionary<string, WorldChunk> chunkData = new();
        readonly Dictionary<string, GameObject> live = new();
        Transform root; string hoodId;
        TrafficPlan traffic;
        /// <summary>Streets and cars of the neighbourhood drawn now; null in a room.</summary>
        public TrafficPlan Traffic => IsRoom ? null : traffic;
        public WorldHood Hood { get; private set; }
        /// <summary>The name of the neighbourhood or of the place one is in.</summary>
        public string PlaceName { get; private set; } = "";

        GameObject roomObject;
        /// <summary>The place drawn now: an outdoor neighbourhood id, or a room id while inside one; null when nothing is drawn.</summary>
        public string HoodId => hoodId;
        public bool IsRoom => roomObject != null;
        public GameObject RoomObject => roomObject;
        /// <summary>A yard or platform: entered like a room, but under the open sky.</summary>
        public bool IsOutdoor => roomObject == null || outdoor;
        bool outdoor;

        /// <summary>Just inside the door of the nearest café among the loaded blocks.</summary>
        public Vector3? CafeDoor(Vector3 from)
        {
            Vector3? best = null;
            foreach (var id in live.Keys)
                foreach (var it in chunkData[id].items)
                {
                    if (it.art != "cb_cafe") continue;
                    bool side = it.face % 2 != 0; float deep = (side ? it.w : it.d) / 2 - .8f;
                    var door = Coordinates.ToUnity(it.x + (it.face == 1 ? deep : it.face == 3 ? -deep : 0), it.z + (it.face == 0 ? deep : it.face == 2 ? -deep : 0)) + Vector3.up;
                    if (best == null || (door - from).sqrMagnitude < (best.Value - from).sqrMagnitude) best = door;
                }
            return best;
        }
        public int TotalChunks => chunkData.Count;
        public IReadOnlyDictionary<string, GameObject> LiveChunks => live;

        string Folder => string.IsNullOrEmpty(worldFolder) ? Path.Combine(Application.streamingAssetsPath, "World") : worldFolder;

        /// <summary>True when the world export has this outdoor place (rooms and homes are not exported).</summary>
        public bool HasHood(string id) => File.Exists(Path.Combine(Folder, "hoods", id + ".json"));

        /// <summary>Removes everything drawn (we are inside a room, nothing outdoors to show).</summary>
        public bool HasRoom(string id) => File.Exists(Path.Combine(Folder, "rooms", id + ".json"));

        void OnDestroy()
        {
            if (root != null) Destroy(root.gameObject);
        }

        public void Clear()
        {
            if (roomObject != null) Destroy(roomObject); roomObject = null;
            foreach (var go in live.Values) Destroy(go);
            live.Clear(); chunkData.Clear(); hoodId = null; traffic = null; Hood = null;
        }

        /// <summary>Draws one room: floor, low walls on the four sides (unless outdoors) and its furniture/walls as boxes.</summary>
        public void LoadRoom(string id)
        {
            Clear();
            var room = JsonUtility.FromJson<WorldRoom>(File.ReadAllText(Path.Combine(Folder, "rooms", id + ".json")));
            if (room.schema != 1) throw new InvalidOperationException("unsupported world schema " + room.schema);
            if (root == null) root = new GameObject("World").transform;
            root.name = "World " + id; hoodId = id; PlaceName = room.name; outdoor = room.outdoor;
            roomObject = new GameObject("Room " + id); roomObject.transform.SetParent(root, false);
            // Colours of the approved room studies (tools/design-review/rooms.py): tile floor, cream walls, one accent per kind of place.
            var accent = WorldArt.Hex(Accent(id, room.look));
            var cream = WorldArt.Hex("fff4d6");
            float ex = room.edge.x, ez = room.edge.z;
            Cube(roomObject.transform, "floor", 0, 0, ex * 2, ez * 2, 0.12f, -0.06f, WorldArt.Hex(room.outdoor ? "bdb99b" : room.home || id == "lodging" ? "b58a5e" : "e9e4da"));
            if (!room.outdoor)
            {
                const float t = 0.2f, wallH = 1.2f;   // low walls so the follow camera still sees in
                Cube(roomObject.transform, "wall north", 0, -ez, ex * 2 + t, t, wallH, wallH / 2, cream);
                Cube(roomObject.transform, "wall south", 0, ez, ex * 2 + t, t, wallH, wallH / 2, cream);
                Cube(roomObject.transform, "wall west", -ex, 0, t, ez * 2, wallH, wallH / 2, cream);
                Cube(roomObject.transform, "wall east", ex, 0, t, ez * 2, wallH, wallH / 2, cream);
                foreach (var side in new[] { -1, 1 })
                {
                    Cube(roomObject.transform, "coping", 0, side * ez, ex * 2 + t + .06f, t + .06f, .1f, wallH + .05f, accent);
                    Cube(roomObject.transform, "coping", side * ex, 0, t + .06f, ez * 2, .1f, wallH + .05f, accent);
                }
            }
            Cube(roomObject.transform, "entry mat", room.inside.x, room.inside.z, 1.98f, .95f, .02f, .012f, accent);
            foreach (var b in room.solids)
            {
                if (b.art != null && b.art.StartsWith("vh_") && WorldArt.Create(b.art, roomObject.transform) is { } vehicle)
                {
                    vehicle.name = "Furniture " + b.art;
                    vehicle.transform.SetPositionAndRotation(Coordinates.ToUnity(b.x, b.z), Quaternion.Euler(0, Coordinates.VehicleYawToUnity(0), 0));
                    continue;
                }
                if (BuildArt(b.art, "Furniture " + b.art, roomObject.transform, b.x, b.z, b.w, b.d, 0, b.turn, Mathf.Max(1, b.copies))) continue;
                bool wall = b.kind == "wall";
                // Only the shower tray has no approved model.
                float h = wall ? 2.6f : 0.12f;
                Cube(roomObject.transform, wall ? "wall" : "shower", b.x, b.z, b.w, b.d, h, h / 2, wall ? cream : WorldArt.Hex("f4f6f5"));
            }
            if (room.extra != null)
                foreach (var e in room.extra)
                {
                    var prop = WorldArt.Create(e.art, roomObject.transform);
                    if (prop == null) continue;
                    prop.name = "Prop " + e.art;
                    prop.transform.SetPositionAndRotation(Coordinates.ToUnity(e.x, e.z), Quaternion.Euler(0, -90 * e.turn, 0));
                }
        }

        static string Accent(string id, string look) => id switch
        {
            "market" => "116c63", "barber" => "603467", "office" => "31506b", "school" or "university" or "jobs" => "216258", "police" => "31506b",
            _ => look switch { "shop" => "116c63", "kitchen" => "603467", "clinic" => "216258", "home" or "room" => "116c63", _ => "31506b" },
        };

        static void Cube(Transform parent, string name, float x, float z, float w, float d, float h, float y, Color color)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name; go.transform.SetParent(parent, false);
            go.transform.position = Coordinates.ToUnity(x, z, y); go.transform.localScale = new Vector3(w, h, d);
            Destroy(go.GetComponent<Collider>());
            go.GetComponent<Renderer>().sharedMaterial = WorldArt.Make("plain_" + ColorUtility.ToHtmlStringRGB(color), color);
        }

        public void LoadHood(string id)
        {
            if (roomObject != null) { Destroy(roomObject); roomObject = null; }
            foreach (var go in live.Values) Destroy(go);
            live.Clear(); chunkData.Clear(); hoodId = id;
            var hood = JsonUtility.FromJson<WorldHood>(File.ReadAllText(Path.Combine(Folder, "hoods", id + ".json")));
            if (hood.schema != 1) throw new InvalidOperationException("unsupported world schema " + hood.schema);
            foreach (var c in hood.chunks) chunkData[c.id] = c;
            if (root == null) root = new GameObject("World").transform;
            root.name = "World " + id;
            traffic = hood.traffic; Hood = hood; PlaceName = hood.name + " Mahallesi";
        }

        /// <summary>Builds the chunks within `radiusChunks` of the point (server coordinates) and drops the ones outside.</summary>
        public void LoadAround(double x, double z, int radiusChunks)
        {
            int cx = Mathf.FloorToInt((float)x / ChunkSize), cz = Mathf.FloorToInt((float)z / ChunkSize);
            var wanted = new HashSet<string>();
            foreach (var (id, c) in chunkData)
            {
                var (ix, iz) = Parse(id);
                if (Mathf.Abs(ix - cx) <= radiusChunks && Mathf.Abs(iz - cz) <= radiusChunks) wanted.Add(id);
            }
            foreach (var id in new List<string>(live.Keys)) if (!wanted.Contains(id)) { Destroy(live[id]); live.Remove(id); }
            foreach (var id in wanted) if (!live.ContainsKey(id)) live[id] = Build(chunkData[id]);
        }

        static (int, int) Parse(string chunkId)
        {
            var tail = chunkId.Substring(chunkId.LastIndexOf("/c", StringComparison.Ordinal) + 2).Split('_');
            return (int.Parse(tail[0]), int.Parse(tail[1]));
        }

        /// <summary>Places the model on its footprint (`height` 0 keeps its own height); `turns` counts quarter turns like `face`.</summary>
        static bool BuildArt(string asset, string name, Transform parent, float x, float z,
            float width, float depth, float height, int turns, int copies = 1)
        {
            var size = WorldArt.Size(asset);
            if (size == null || width <= 0 || depth <= 0) return false;
            bool turned = turns % 2 != 0, alongX = width > depth;
            for (int i = 0; i < copies; i++)
            {
                var model = WorldArt.Create(asset, parent);
                if (model == null) return false;
                float step = i - (copies - 1) * .5f, w = alongX ? width / copies : width, d = alongX ? depth : depth / copies;
                model.name = name;
                model.transform.SetPositionAndRotation(Coordinates.ToUnity(x + (alongX ? step * w : 0), z + (alongX ? 0 : step * d)),
                    Quaternion.Euler(0, -90 * turns, 0));
                model.transform.localScale = new Vector3((turned ? d : w) / size.w, height > 0 ? height / size.h : 1f, (turned ? w : d) / size.d);
            }
            return true;
        }

        /// <summary>How high the ground is: the pavement along a street stands a kerb above the carriageway (drawing only).</summary>
        public float HeightAt(double x, double z)
        {
            if (traffic?.streets == null || IsRoom) return 0;
            bool pavement = false;
            foreach (var s in traffic.streets)
            {
                bool alongX = s.along == "x";
                double along = alongX ? x : z, across = Math.Abs(alongX ? z - s.z : x - s.x);
                if (along < s.from - .5 || along > s.to + .5) continue;
                if (across < s.width / 2) return 0;
                if (across < s.width / 2 * (7.1 / 4.4)) pavement = true;
            }
            return pavement ? Kerb : 0;
        }
        const float Kerb = .1f;

        void BuildDecor(WorldDecor d, Transform parent)
        {
            var model = WorldArt.Create(d.art, parent, d.color);
            if (model == null) return;
            model.name = d.art;
            bool road = d.art.StartsWith("rd_") && d.art != "rd_street_sign", vehicle = d.art.StartsWith("vh_");
            float s = d.s > 0 ? d.s : 1;
            // The road modules have their carriageway at 0.10 m; it goes to the level people walk on.
            model.transform.SetPositionAndRotation(Coordinates.ToUnity(d.x, d.z, road ? -Kerb : HeightAt(d.x, d.z)),
                Quaternion.Euler(0, vehicle ? Coordinates.VehicleYawToUnity(d.turn * Mathf.Deg2Rad) : -d.turn, 0));
            model.transform.localScale = new Vector3(d.sx > 0 ? d.sx : s, s, d.sz > 0 ? d.sz : s);
            if (string.IsNullOrEmpty(d.text)) return;
            if (d.art == "cx_gantry") Sign(d.text, parent, d.x, d.z, 4.35f, d.face, .42f, .09f);
            else { Sign(d.text, parent, d.x - .23f, d.z, 2.12f, 0, .05f, .045f); Sign(d.text, parent, d.x - .23f, d.z, 2.12f, 2, .05f, .045f); }
        }

        /// <summary>Words on a board, readable from the side `face` looks to.</summary>
        static void Sign(string text, Transform parent, float x, float z, float y, int face, float outward, float size)
        {
            var label = new GameObject("Sign " + text).AddComponent<TextMesh>();
            label.transform.SetParent(parent, false);
            float dx = face == 1 ? outward : face == 3 ? -outward : 0, dz = face == 0 ? outward : face == 2 ? -outward : 0;
            label.transform.SetPositionAndRotation(Coordinates.ToUnity(x + dx, z + dz, y), Quaternion.Euler(0, 180 - 90 * face, 0));
            label.text = text; label.anchor = TextAnchor.MiddleCenter; label.alignment = TextAlignment.Center;
            label.fontSize = 64; label.characterSize = size; label.color = WorldArt.Hex("f3e8cd");
        }

        void BuildMarket(WorldItem item, Transform parent)
        {
            var model = Instantiate(Resources.Load<GameObject>("Buildings/cb_market_v21"), parent);
            model.name = item.id;
            model.transform.position = Coordinates.ToUnity(item.x, item.z);
            var group = model.GetComponent<LODGroup>() ?? model.AddComponent<LODGroup>();
            var levels = new LOD[3];
            foreach (var renderer in model.GetComponentsInChildren<MeshRenderer>(true))
            {
                var slots = renderer.sharedMaterials;
                for (int i = 0; i < slots.Length; i++)
                {
                    var name = slots[i].name;
                    slots[i] = WorldArt.Make(name, WorldArt.Hex(name.Substring(name.LastIndexOf('_') + 1)), name.StartsWith("glass_") ? .7f : .16f);
                }
                renderer.sharedMaterials = slots;
                int index = int.Parse(renderer.name.Substring(renderer.name.Length - 1));
                levels[index] = new LOD(index == 0 ? .35f : index == 1 ? .15f : .01f, new Renderer[] { renderer });
            }
            group.SetLODs(levels);
            group.RecalculateBounds();
        }

        GameObject Build(WorldChunk chunk)
        {
            var parent = new GameObject("Chunk " + chunk.id).transform; parent.SetParent(root, false);
            foreach (var it in chunk.items)
            {
                if (it.id == "district:building:market") { BuildMarket(it, parent); continue; }
                if (it.kind == "road" || it.id == "district:building:site") continue;                             // drawn by the pieces in `decor`
                if (it.h > 0 && it.art != null && it.art.StartsWith("vh_"))
                {
                    var machine = WorldArt.Create(it.art, parent);
                    if (machine != null)
                    {
                        machine.name = it.id;
                        machine.transform.SetPositionAndRotation(Coordinates.ToUnity(it.x, it.z), Quaternion.Euler(0, -90 * it.face - it.turn, 0));
                        continue;
                    }
                }
                if (it.h > 0 && BuildArt(it.art, it.id, parent, it.x, it.z, it.w, it.d, it.h, it.face + it.turn / 90)) continue;
                bool isFlat = it.h <= 0.01f;
                // Flat areas lie just above the ground; their top is what is seen.
                Cube(parent, it.id, it.x, it.z, it.w, it.d, isFlat ? 0.1f : it.h, isFlat ? -0.04f : it.h / 2f, Colour(it.kind));
            }
            if (chunk.decor != null) foreach (var d in chunk.decor) BuildDecor(d, parent);
            return parent.gameObject;
        }

        static Color Colour(string kind) => WorldArt.Hex(kind switch
        {
            "lake" or "reservoir" => "4aa3b5",
            "field" => "8a6a3f", "vineyard" => "7a7f45", "park" or "pitch" => "7fab54",
            "sand" => "e8d5a0", "square" or "promenade" => "cbb79a", "pier" => "a5794e",
            "lot" => "b7a57f", "parking" or "runway" or "apron" or "helipad" => "5f6468",
            "court" => "c4684a", "rails" => "6a5a4b",
            _ => "d1c7b2",
        });
    }
}
