using System;
using System.IO;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class VehicleSpec { public string id, name; public float length, width, max; public int color; public bool open; }
    [Serializable] public class ProductSpec { public string sku, name; public int priceMinor; }
    [Serializable] public class ShelfSpec { public string id, name, sku; }
    [Serializable] public class InteractionPoint { public string zone, action, target, name; public float x, z, reach; }
    [Serializable] public class RentalSpec { public string id, name; public int feeMinor; }
    [Serializable] public class NamedColour { public string id; public int color; }
    [Serializable] public class GameConfigData {
        public NamedColour[] clothing, skins, hairs;
        public InteractionPoint[] interactions;
        public RentalSpec[] rentals;
        public float boardReach, minutesPerDay;
        public int schema; public float walkSpeed, runSpeed, tickSeconds; public int maxTicksPerMessage; public VehicleSpec[] vehicles; public ProductSpec[] products; public string[] phrases; public ShelfSpec[] shelves; }

    /// <summary>Game numbers shared with the server, read from StreamingAssets/World/config.json (written by tools/world-exporter).</summary>
    public static class GameConfig
    {
        static GameConfigData data;
        public static string Folder = null;   // tests may point this elsewhere

        public static GameConfigData Data
        {
            get
            {
                if (data != null) return data;
                var folder = Folder ?? Path.Combine(Application.streamingAssetsPath, "World");
                data = JsonUtility.FromJson<GameConfigData>(File.ReadAllText(Path.Combine(folder, "config.json")));
                if (data.schema != 1) throw new InvalidOperationException("unsupported config schema " + data.schema);
                return data;
            }
        }

        public static int Colour(NamedColour[] list, string id, int otherwise)
        {
            foreach (var c in list) if (c.id == id) return c.color;
            return otherwise;
        }

        public static string ProductName(string sku)
        {
            foreach (var p in Data.products) if (p.sku == sku) return p.name;
            return sku;
        }

        public static VehicleSpec Vehicle(string model)
        {
            foreach (var v in Data.vehicles) if (v.id == model) return v;
            return new VehicleSpec { id = model, length = 3.3f, width = 1.6f, color = 0x888888 };
        }
    }
}
