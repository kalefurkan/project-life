using System;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>Turns the wheels of a vehicle model by the distance it moved. The set exports every wheel as its own `Wheel_*` object with its pivot on the axle.</summary>
    public class WheelSpin : MonoBehaviour
    {
        Transform[] wheels; float[] radius; Vector3 last;
        public float Turned { get; private set; }

        void Start()
        {
            var found = new System.Collections.Generic.List<Transform>();
            foreach (var t in GetComponentsInChildren<Transform>()) if (t.name.StartsWith("Wheel_")) found.Add(t);
            wheels = found.ToArray(); radius = new float[wheels.Length];
            for (int i = 0; i < wheels.Length; i++) radius[i] = Mathf.Max(.1f, wheels[i].GetComponent<MeshFilter>().sharedMesh.bounds.size.magnitude * wheels[i].lossyScale.y / 2.9f);
            last = transform.position;
        }

        void LateUpdate()
        {
            var moved = transform.position - last; last = transform.position;
            float along = Vector3.Dot(moved, transform.forward);
            if (Mathf.Abs(along) > 3f || along == 0) return;       // a change of place is not driving
            for (int i = 0; i < wheels.Length; i++)
            {
                float angle = along / radius[i] * Mathf.Rad2Deg;
                wheels[i].Rotate(transform.right, angle, Space.World);
                if (i == 0) Turned += angle;
            }
        }
    }

    /// <summary>Draws the street traffic of the neighbourhood on screen. Same cars, same places as in the web client.</summary>
    public class TrafficView : MonoBehaviour
    {
        public WorldImporter world;
        TrafficPlan plan; TrafficSim sim; Transform root; Transform[] cars; double[] heading;
        public int CarCount => cars?.Length ?? 0;
        public Transform Car(int i) => cars[i];

        void OnDestroy() { if (root != null) Destroy(root.gameObject); }

        void Load(TrafficPlan next)
        {
            if (root != null) Destroy(root.gameObject);
            plan = next; sim = null; cars = null; root = null;
            if (plan?.cars == null || plan.cars.Length == 0) return;
            sim = new TrafficSim(plan); root = new GameObject("Traffic").transform;
            cars = new Transform[plan.cars.Length]; heading = new double[cars.Length];
            for (int i = 0; i < cars.Length; i++)
            {
                var car = new GameObject("Traffic " + plan.cars[i].kind).transform; car.SetParent(root, false);
                WorldArt.Create("vh_" + plan.cars[i].kind, car, plan.cars[i].color);
                car.gameObject.AddComponent<WheelSpin>(); cars[i] = car;
            }
            BuildLights();
        }

        void Update()
        {
            var wanted = world != null ? world.Traffic : null;
            if (!ReferenceEquals(wanted, plan)) Load(wanted);
            if (sim == null) return;
            double now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() / 1000.0, alpha = sim.RunTo(now);
            for (int i = 0; i < cars.Length; i++)
            {
                var a = sim.previous[i]; var b = sim.current[i]; var c = plan.cars[i]; bool alongX = plan.streets[c.road].along == "x";
                double want = Math.Atan2(alongX ? 0 : -c.dir, alongX ? c.dir : 0), d = want - heading[i];
                d = Math.Atan2(Math.Sin(d), Math.Cos(d));
                heading[i] += Math.Abs(d) > 2.5 ? d : d * Math.Min(1, Time.deltaTime * 6);
                // A car that leaves at one edge of the map comes back at the other: it jumps, it does not fly across.
                double x = Math.Abs(b.x - a.x) > 5 ? b.x : a.x + (b.x - a.x) * alpha, z = Math.Abs(b.z - a.z) > 5 ? b.z : a.z + (b.z - a.z) * alpha;
                cars[i].SetPositionAndRotation(Coordinates.ToUnity(x, z), Quaternion.Euler(0, Coordinates.VehicleYawToUnity(heading[i]), 0));
            }
            ShowLights(now);
        }

        // ---- traffic lights: a pole at the corner of every junction with a head for each street ----
        Renderer[][] heads;
        void BuildLights()
        {
            heads = null;
            if (!plan.lights) return;
            heads = new Renderer[plan.junctions.Length * 2][];
            for (int i = 0; i < plan.junctions.Length; i++)
            {
                var j = plan.junctions[i];
                var pole = Shape(PrimitiveType.Cylinder, "pole", "31444c", root, Coordinates.ToUnity(j.x + j.halfZ + 1, j.z + j.halfX + 1, 1.65f), new Vector3(.14f, 1.65f, .14f));
                pole.name = "Signal";
                for (int k = 0; k < 2; k++)   // 0: for drivers along x (faces east), 1: along z (faces south)
                {
                    var head = new GameObject("head").transform; head.SetParent(root, false);
                    head.SetPositionAndRotation(Coordinates.ToUnity(j.x + j.halfZ + 1, j.z + j.halfX + 1, 2.8f), Quaternion.Euler(0, k == 0 ? -90 : 0, 0));
                    Shape(PrimitiveType.Cube, "box", "243541", head, head.TransformPoint(new Vector3(0, 0, .14f)), new Vector3(.32f, .95f, .22f));
                    heads[i * 2 + k] = new Renderer[3];
                    for (int l = 0; l < 3; l++) heads[i * 2 + k][l] = Shape(PrimitiveType.Sphere, "lamp", "2b2f31", head, head.TransformPoint(new Vector3(0, .3f - l * .3f, .26f)), Vector3.one * .2f).GetComponent<Renderer>();
                }
            }
        }

        static GameObject Shape(PrimitiveType type, string name, string hex, Transform parent, Vector3 at, Vector3 size)
        {
            var go = GameObject.CreatePrimitive(type); go.name = name; Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false); go.transform.position = at; go.transform.localScale = size;
            if (parent != null) go.transform.rotation = parent.rotation;
            go.GetComponent<Renderer>().sharedMaterial = WorldArt.Make("plain_" + hex, WorldArt.Hex(hex)); return go;
        }

        static readonly string[] names = { "red", "yellow", "green" }, on = { "e2483c", "eab23c", "4cc26b" };
        static Material Glow(int i)
        {
            var m = WorldArt.Make("signal_" + names[i], WorldArt.Hex(on[i]));
            m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor", WorldArt.Hex(on[i]) * 1.6f); return m;
        }
        void ShowLights(double now)
        {
            if (heads == null) return;
            for (int i = 0; i < heads.Length; i++)
            {
                var shown = TrafficSim.SignalAt(i % 2 == 0, now, plan.junctions[i / 2].offset);
                for (int l = 0; l < 3; l++) heads[i][l].sharedMaterial = names[l] == shown ? Glow(l) : WorldArt.Make("plain_2b2f31", WorldArt.Hex("2b2f31"));
            }
        }
    }
}
