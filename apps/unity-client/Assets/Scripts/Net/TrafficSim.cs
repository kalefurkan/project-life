using System;

namespace ProjectLife.Net
{
    [Serializable] public class TrafficStreet { public string along; public double x, z, from, to, lane, width; public bool openFrom, openTo; }
    [Serializable] public class TrafficJunction { public double x, z, offset, halfX, halfZ; }
    [Serializable] public class TrafficCar { public string kind; public int color, road, dir, seed; public double half, at, max; [NonSerialized] public double v; [NonSerialized] public int turned; }
    [Serializable] public class TrafficPlan { public TrafficStreet[] streets; public bool lights; public TrafficJunction[] junctions; public TrafficCar[] cars; }

    /// <summary>
    /// The street traffic everybody sees in the same place: the same rules and the same shared clock as `trafficSim` in
    /// packages/world-system/src/traffic.ts (compared with a trace of it in the tests). It is scenery: nothing here reaches the server.
    /// </summary>
    public class TrafficSim
    {
        public readonly TrafficPlan plan;
        public readonly (double x, double z)[] previous, current;
        readonly (int road, int dir, double at)[] start;
        const double Step = .1, Window = 900;
        double time = -1; long window = -1;

        public TrafficSim(TrafficPlan plan)
        {
            this.plan = plan; int n = plan.cars.Length;
            previous = new (double, double)[n]; current = new (double, double)[n]; start = new (int, int, double)[n];
            for (int i = 0; i < n; i++) start[i] = (plan.cars[i].road, plan.cars[i].dir, plan.cars[i].at);
        }

        static double LaneOf(TrafficStreet s, int dir) => s.along == "x" ? s.z + dir * s.lane : s.x - dir * s.lane;
        static (double x, double z) Position(TrafficStreet s, double at, int dir) => s.along == "x" ? (at, LaneOf(s, dir)) : (LaneOf(s, dir), at);
        (double x, double z) Place(TrafficCar c) => Position(plan.streets[c.road], c.at, c.dir);

        public static string SignalAt(bool alongX, double t, double offset)
        {
            const double green = 9, yellow = 2, period = 24, half = 12;
            double p = (((t + offset) % period) + period) % period, q = alongX ? p : (p + half) % period;
            return q < green ? "green" : q < green + yellow ? "yellow" : "red";
        }

        double StopAhead(bool alongX, double across, double at, int dir, double t)
        {
            double best = double.PositiveInfinity;
            if (!plan.lights) return best;
            foreach (var j in plan.junctions)
            {
                if (Math.Abs((alongX ? j.z : j.x) - across) > 1.6) continue;
                double line = alongX ? j.x - dir * (j.halfZ + 1.4) : j.z - dir * (j.halfX + 1.4), gap = (line - at) * dir;
                if (gap < -.2 || gap >= best) continue;
                var s = SignalAt(alongX, t, j.offset);
                if (s == "red" || (s == "yellow" && gap > 1.5)) best = Math.Max(0, gap);
            }
            return best;
        }

        bool Turn(TrafficCar c, double from, double to)
        {
            var s = plan.streets[c.road]; bool sx = s.along == "x";
            foreach (var j in plan.junctions)
            {
                if (Math.Abs((sx ? j.z : j.x) - (sx ? s.z : s.x)) > .5) continue;
                int cross = Array.FindIndex(plan.streets, o => o.along != s.along && Math.Abs((o.along == "x" ? o.z : o.x) - (sx ? j.x : j.z)) < .5
                    && (o.along == "x" ? j.x : j.z) > o.from && (o.along == "x" ? j.x : j.z) < o.to);
                if (cross < 0) continue;
                var street = plan.streets[cross];
                double here = street.along == "x" ? j.x : j.z, mine = sx ? j.x : j.z;
                bool end = c.dir > 0 ? !s.openTo && s.to - mine < 2 : !s.openFrom && mine - s.from < 2;
                bool Room(int d) => d > 0 ? street.to - here >= 12 : here - street.from >= 12;
                long choice = (c.seed + c.turned * 13 + (long)Math.Floor(j.x + j.z + .5)) % 4;
                if (end && choice < 2) choice = Room(1) ? 2 : 3;
                if (choice < 2) continue;
                int dir = choice == 2 ? 1 : -1;
                if (!Room(dir)) { if (!end || !Room(-dir)) continue; dir = -dir; }
                double enter = LaneOf(street, dir);
                if ((enter - from) * c.dir > 0 && (enter - to) * c.dir <= 0)
                {
                    var p = Place(c); c.road = cross; c.dir = dir; c.at = street.along == "x" ? p.x : p.z; c.turned++; return true;
                }
            }
            return false;
        }

        void Reset(long w)
        {
            window = w; time = w * Window;
            for (int i = 0; i < plan.cars.Length; i++)
            {
                var c = plan.cars[i]; (c.road, c.dir, c.at) = start[i]; c.v = 0; c.turned = 0;
                previous[i] = current[i] = Place(c);
            }
        }

        void Advance()
        {
            var cars = plan.cars; var where = new (double x, double z)[cars.Length];
            for (int i = 0; i < cars.Length; i++) where[i] = Place(cars[i]);
            for (int i = 0; i < cars.Length; i++)
            {
                var c = cars[i]; var s = plan.streets[c.road]; bool sx = s.along == "x"; var p = where[i];
                double dx = sx ? c.dir : 0, dz = sx ? 0 : c.dir;
                double clear = StopAhead(sx, sx ? s.z : s.x, c.at + c.dir * c.half, c.dir, time);
                for (int k = 0; k < cars.Length; k++)
                {
                    if (k == i) continue;
                    double ahead = (where[k].x - p.x) * dx + (where[k].z - p.z) * dz;
                    if (ahead <= 0) continue;
                    if (Math.Abs((where[k].x - p.x) * dz) + Math.Abs((where[k].z - p.z) * dx) < 1) clear = Math.Min(clear, ahead - (c.half + cars[k].half - 1.5));
                }
                double target = clear < 1.2 ? 0 : clear < 6 ? c.max * Math.Min(1, clear / 6) : c.max;
                c.v += (target - c.v) * Math.Min(1, Step * (target < c.v ? 7 : 1.6));
                double from = c.at; c.at += c.dir * c.v * Step;
                if (!Turn(c, from, c.at) && (c.at > s.to || c.at < s.from))
                {
                    if (c.dir > 0 ? s.openTo : s.openFrom) c.at = c.dir > 0 ? s.from : s.to;
                    else { c.dir = -c.dir; c.at = c.dir > 0 ? s.from : s.to; }
                }
                previous[i] = current[i]; current[i] = Place(c);
            }
            time += Step;
        }

        /// <summary>Brings the traffic to time t (Unix seconds); returns how far t lies between the last two steps (0–1).</summary>
        public double RunTo(double t)
        {
            long w = (long)Math.Floor(t / Window);
            if (w != window) Reset(w);
            while (time < t) Advance();
            return Math.Min(1, Math.Max(0, (t - (time - Step)) / Step));
        }
    }
}
