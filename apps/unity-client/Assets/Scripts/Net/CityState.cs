using Colyseus.Schema;

namespace ProjectLife.Net
{
    // Mirrors apps/game-server/src/rooms.ts (Player, Vehicle, CityState). Field order = schema index.
    // TODO(V2.1 contracts): generate this file from the server definition (npx schema-codegen) instead of hand-keeping it.
    public partial class Player : Schema
    {
        [Type(0, "string")] public string id = default;
        [Type(1, "string")] public string name = default;
        [Type(2, "string")] public string outfit = default;
        [Type(3, "string")] public string appearance = default;
        [Type(4, "string")] public string activity = default;
        [Type(5, "string")] public string gesture = default;
        [Type(6, "string")] public string vehicle = default;
        [Type(7, "string")] public string zone = default;
        [Type(8, "string")] public string place = default;
        [Type(9, "number")] public double x = default;
        [Type(10, "number")] public double z = default;
    }

    public partial class Vehicle : Schema
    {
        [Type(0, "string")] public string id = default;
        [Type(1, "string")] public string model = default;
        [Type(2, "string")] public string owner = default;
        [Type(3, "string")] public string label = default;
        [Type(4, "string")] public string driver = default;
        [Type(5, "string")] public string zone = default;
        [Type(6, "number")] public double x = default;
        [Type(7, "number")] public double z = default;
        [Type(8, "number")] public double h = default;
        [Type(9, "number")] public double v = default;
        [Type(10, "number")] public double fuel = default;
        [Type(11, "number")] public double service = default;
        [Type(12, "boolean")] public bool open = default;
        [Type(13, "string")] public string riders = default;
    }

    public partial class CityState : Schema
    {
        [Type(0, "map", typeof(MapSchema<Player>))] public MapSchema<Player> players = null;
        [Type(1, "map", typeof(MapSchema<Vehicle>))] public MapSchema<Vehicle> vehicles = null;
    }
}
