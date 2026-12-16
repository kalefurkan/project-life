using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class WorldArtSize { public string id; public float w,h,d; }
    [Serializable] public class WorldArtBounds { public WorldArtSize[] entries; }
    [Serializable] public class WorldItem { public string id, kind, name; public float x, z, w, d, h; public int face; }
    [Serializable] public class WorldTree { public float x, z; }
    [Serializable] public class WorldChunk { public string id; public WorldItem[] items; public WorldTree[] trees; }
    [Serializable] public class WorldHood { public int schema; public string id, name, theme, ground; public float chunkSize; public WorldChunk[] chunks; }

    [Serializable] public class RoomPoint { public float x, z; }
    [Serializable] public class RoomSolid { public float x, z, w, d; public string kind; }
    [Serializable] public class WorldRoom { public int schema; public string id, name, look; public bool outdoor, home; public RoomPoint edge, inside, spawn; public RoomSolid[] solids; }

    /// <summary>
    /// V2.1 world importer: reads the JSON written by tools/world-exporter and builds only the chunks near a point
    /// (never the whole map at once). Geometry is placeholder boxes by design; real buildings come from the Blender factory.
    /// Server coordinates are converted with <see cref="Coordinates"/>.
    /// </summary>
    public class WorldImporter : MonoBehaviour
    {
        public string worldFolder;                       // defaults to StreamingAssets/World
        public const float ChunkSize = 20f;
        readonly Dictionary<string, WorldChunk> chunkData = new();
        readonly Dictionary<string, GameObject> live = new();
        Transform root; string hoodId;
        Material flat, solid;

        GameObject roomObject;
        /// <summary>The place drawn now: an outdoor neighbourhood id, or a room id while inside one; null when nothing is drawn.</summary>
        public string HoodId => hoodId;
        public bool IsRoom => roomObject != null;
        public GameObject RoomObject => roomObject;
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
            foreach (var material in marketMaterials.Values) Destroy(material);
        }

        public void Clear()
        {
            if (roomObject != null) Destroy(roomObject); roomObject = null;
            foreach (var go in live.Values) Destroy(go);
            live.Clear(); chunkData.Clear(); hoodId = null;
        }

        /// <summary>Draws one room: floor, low walls on the four sides (unless outdoors) and its furniture/walls as boxes.</summary>
        public void LoadRoom(string id)
        {
            Clear();
            var room = JsonUtility.FromJson<WorldRoom>(File.ReadAllText(Path.Combine(Folder, "rooms", id + ".json")));
            if (room.schema != 1) throw new InvalidOperationException("unsupported world schema " + room.schema);
            if (root == null) root = new GameObject("World").transform;
            root.name = "World " + id; hoodId = id;
            var shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var mat = new Material(shader);
            roomObject = new GameObject("Room " + id); roomObject.transform.SetParent(root, false);
            Cube(roomObject.transform, "floor", 0, 0, room.edge.x * 2, room.edge.z * 2, 0.12f, 0f, room.home ? new Color(0.72f, 0.6f, 0.45f) : new Color(0.62f, 0.62f, 0.66f), mat);
            if (!room.outdoor)
            {
                const float t = 0.2f, wallH = 1.2f;   // low walls so the follow camera still sees in
                var c = new Color(0.85f, 0.83f, 0.78f);
                Cube(roomObject.transform, "wall north", 0, -room.edge.z, room.edge.x * 2 + t, t, wallH, wallH / 2, c, mat);
                Cube(roomObject.transform, "wall south", 0, room.edge.z, room.edge.x * 2 + t, t, wallH, wallH / 2, c, mat);
                Cube(roomObject.transform, "wall west", -room.edge.x, 0, t, room.edge.z * 2, wallH, wallH / 2, c, mat);
                Cube(roomObject.transform, "wall east", room.edge.x, 0, t, room.edge.z * 2, wallH, wallH / 2, c, mat);
            }
            int furnishing = 0;
            foreach (var b in room.solids)
            {
                if (b.kind == "furniture")
                {
                    var choice = Furnishing(id, room.look, furnishing++);
                    if (BuildArt(choice.id, "Furniture " + choice.id, roomObject.transform,
                        b.x, b.z, b.w, b.d, 0, choice.turn, choice.copies)) continue;
                }
                float h = b.kind == "wall" ? 2.6f : 0.9f;
                Cube(roomObject.transform, b.kind, b.x, b.z, b.w, b.d, h, h / 2, b.kind == "wall" ? new Color(0.9f, 0.9f, 0.88f) : new Color(0.55f, 0.4f, 0.3f), mat);
            }
        }

        static void Cube(Transform parent, string name, float x, float z, float w, float d, float h, float y, Color color, Material shared)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name; go.transform.SetParent(parent, false);
            go.transform.position = Coordinates.ToUnity(x, z, y); go.transform.localScale = new Vector3(w, h, d);
            Destroy(go.GetComponent<Collider>());
            var r = go.GetComponent<Renderer>(); r.sharedMaterial = shared; r.material.color = color;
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
            var shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            flat = new Material(shader); solid = new Material(shader);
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

        static readonly Dictionary<string,string[]> roomFurniture = new()
        {
            ["market"] = new[] {"in_gondola_a","in_gondola_c","in_gondola_a","in_checkout_a","in_fridge_b","in_produce","in_deli","in_drinks","in_baskets"},
            ["barber"] = new[] {"in_station_a","in_station_c","in_barber_chair_a","in_barber_chair_c","in_wait_a","in_product_stand","in_wash"},
            ["office"] = new[] {"in_desk_a","in_desk_b","in_desk_c","in_desk_a","in_desk_a","in_desk_a","in_printer","in_filing","in_sofa_a"},
            ["school"] = new[] {"in_class_desk_a","in_class_desk_a","in_class_desk_a","in_class_desk_a","in_class_desk_a","in_class_desk_a","in_teacher_desk","in_bookshelf","in_bookshelf"},
            ["w_hospital"] = new[] {"wk_bed","wk_pharmacy","wk_sink","wk_desk"},
            ["w_airport"] = new[] {"wk_plane","wk_luggage","wk_gate"},
            ["w_farm"] = new[] {"wk_field","wk_seedlings","wk_tractor","wk_animals"},
            ["w_rail"] = new[] {"wk_train","wk_signal","wk_track"},
            ["w_port"] = new[] {"wk_ship","wk_crane","wk_containers"},
            ["w_mine"] = new[] {"wk_cart","wk_lamp","wk_timber"},
            ["w_factory"] = new[] {"wk_conveyor","wk_press","wk_parcels","wk_computer"},
            ["w_workshop"] = new[] {"wk_tools","wk_weld","wk_saw","wk_bench"},
            ["w_depot"] = new[] {"wk_forklift","wk_crates","wk_parcels"},
            ["w_garage"] = new[] {"wk_lift","wk_tyres","wk_tools"},
            ["w_restaurant"] = new[] {"wk_stove","wk_sink","wk_counter","wk_table"},
            ["w_bakery"] = new[] {"wk_oven","wk_dough","wk_pastry","wk_counter"},
            ["w_cafe"] = new[] {"wk_coffee","wk_counter","wk_table"},
            ["w_fire"] = new[] {"wk_hose","wk_ladder","wk_radio"},
            ["w_court"] = new[] {"wk_court","wk_desk","wk_bench"},
            ["w_bank"] = new[] {"wk_safe","wk_counter","wk_computer","wk_desk"},
            ["w_barracks"] = new[] {"wk_course","wk_flag","wk_map"},
            ["w_government"] = new[] {"wk_ballot","wk_booth","wk_posters","wk_podium"},
            ["w_site"] = new[] {"wk_mixer","wk_excavator","wk_rebar","wk_formwork"},
            ["home"] = new[] {"in_bed_a","in_wardrobe_a"},
            ["kitchen"] = new[] {"in_kitchen_a","in_cooler","in_low_cab_a"},
            ["garage"] = new[] {"in_work_desk","in_trolley","in_low_cab_b"},
            ["clinic"] = new[] {"in_bed_b","in_low_cab_a","in_desk_b"},
            ["shop"] = new[] {"in_checkout_b","in_gondola_b","in_bread_rack"},
            ["hall"] = new[] {"in_wait_b","in_desk_c","in_plant_b"},
            ["room"] = new[] {"in_desk_b","in_office_chair_a","in_bookshelf"},
        };
        static (string id, int turn, int copies) Furnishing(string room, string look, int index)
        {
            var key = room.Replace("room:", "");
            if (!roomFurniture.TryGetValue(key, out var assets))
            {
                if (!roomFurniture.TryGetValue(look ?? "", out assets)) return (null,0,1);
                return (assets[index % assets.Length],0,1);
            }
            int turn = key switch
            {
                "market" => index == 5 ? 1 : index == 6 || index == 7 ? -1 : 0,
                "barber" => index == 5 ? 2 : 0,
                "office" => index == 7 ? -1 : 0,
                "school" => index < 6 || index == 8 ? 2 : 0,
                _ => 0,
            };
            return (assets[index % assets.Length],turn,key=="market" && index<3 ? (index==0 ? 4 : 3) : 1);
        }

        readonly Dictionary<string, (GameObject prefab, WorldArtSize size)> worldArt = new();
        bool artLoaded;
        bool BuildArt(string asset, string name, Transform parent, float x, float z,
            float width, float depth, float height, int turns, int copies = 1)
        {
            if (asset == null || width <= 0 || depth <= 0) return false;
            if (!artLoaded)
            {
                artLoaded = true;
                var manifest = Resources.Load<TextAsset>("WorldArt/bounds");
                if (manifest != null)
                    foreach (var entry in JsonUtility.FromJson<WorldArtBounds>(manifest.text).entries)
                        worldArt[entry.id] = (null, entry);
            }
            if (!worldArt.TryGetValue(asset, out var entryData)) return false;
            var (prefab, size) = entryData;
            if (prefab == null)
            {
                prefab = Resources.Load<GameObject>("WorldArt/" + asset);
                if (prefab == null) return false;
                worldArt[asset] = (prefab, size);
            }
            bool turned = turns % 2 != 0;
            for (int i=0; i<copies; i++)
            {
                var model = Instantiate(prefab, parent);
                model.name = name;
                model.transform.SetPositionAndRotation(Coordinates.ToUnity(x,z+(i-(copies-1)*.5f)*depth/copies),
                    Quaternion.Euler(0,-90*turns,0));
                model.transform.localScale = new Vector3(
                    (turned ? depth/copies : width)/size.w, height>0 ? height/size.h : 1f,
                    (turned ? width : depth/copies)/size.d);
                foreach (var renderer in model.GetComponentsInChildren<MeshRenderer>())
                    ApplyPalette(renderer);
            }
            return true;
        }

        void ApplyPalette(MeshRenderer renderer)
        {
            var slots=renderer.sharedMaterials;
            for (int i=0; i<slots.Length; i++)
            {
                if (slots[i]==null) continue;
                var name=slots[i].name;
                if (!marketMaterials.TryGetValue(name,out var material))
                {
                    var hex=name.Substring(name.LastIndexOf('_')+1);
                    if (!ColorUtility.TryParseHtmlString("#"+hex,out var colour)) continue;
                    var shader=Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
                    material=new Material(shader) {name=name,color=colour};
                    material.SetFloat("_Smoothness",name.Contains("glass") ? .7f : .16f);
                    marketMaterials[name]=material;
                }
                slots[i]=material;
            }
            renderer.sharedMaterials=slots;
        }

        readonly Dictionary<string, Material> marketMaterials = new();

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
                    if (!marketMaterials.TryGetValue(name, out var mat))
                    {
                        var hex = name.Substring(name.LastIndexOf('_') + 1);
                        if (!ColorUtility.TryParseHtmlString("#" + hex, out var colour))
                            throw new InvalidOperationException("Missing market palette for " + name);
                        mat = new Material(solid) { name = name, color = colour };
                        mat.SetFloat("_Smoothness", name.StartsWith("glass_") ? .7f : .16f);
                        marketMaterials.Add(name, mat);
                    }
                    slots[i] = mat;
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
                var key = it.id.Split(':')[^1];
                var art = it.kind == "building" ? "cb_"+key : it.kind switch
                {
                    "icehouse" => "cb_w_fishmarket", "stationhall" => "cb_w_rail", "terminal" => "cb_w_airport",
                    "beachbar" or "bazaar" => "cb_"+it.kind, _ => "cb_k_"+it.kind,
                };
                if (it.h>0 && BuildArt(art,it.id,parent,it.x,it.z,it.w,it.d,it.h,it.face)) continue;
                bool isFlat = it.h <= 0.01f || it.kind == "road" || it.kind == "lake" || it.kind == "field" || it.kind == "park";
                float height = isFlat ? 0.1f : it.h;
                var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
                go.name = it.id; go.transform.SetParent(parent, false);
                go.transform.position = Coordinates.ToUnity(it.x, it.z, height / 2f);
                go.transform.localScale = new Vector3(it.w, height, it.d);   // mirror leaves widths unchanged
                Destroy(go.GetComponent<Collider>());                        // collisions are the server's job
                var r = go.GetComponent<Renderer>(); r.sharedMaterial = isFlat ? flat : solid;
                r.material.color = Colour(it.kind);
            }
            foreach (var t in chunk.trees)
            {
                var tree = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                tree.name = "tree"; tree.transform.SetParent(parent, false);
                tree.transform.position = Coordinates.ToUnity(t.x, t.z, 2f); tree.transform.localScale = new Vector3(2f, 3f, 2f);
                Destroy(tree.GetComponent<Collider>());
                tree.GetComponent<Renderer>().material.color = new Color(0.15f, 0.45f, 0.2f);
            }
            return parent.gameObject;
        }

        static Color Colour(string kind) => kind switch
        {
            "road" => new Color(0.25f, 0.25f, 0.27f),
            "lake" => new Color(0.2f, 0.4f, 0.75f),
            "field" or "park" => new Color(0.45f, 0.65f, 0.3f),
            "rails" => new Color(0.4f, 0.35f, 0.3f),
            _ => new Color(0.82f, 0.78f, 0.7f),
        };
    }
}
