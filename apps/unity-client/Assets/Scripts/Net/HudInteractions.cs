using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace ProjectLife.Net
{
    public partial class HudView
    {
        public WalkController walker;
        /// <summary>Set by the bootstrap: borders and the name of the place.</summary>
        public WorldImporter world;
        Button interaction;
        Text prompt;
        string currentZone, interactionNote;
        float interactionNoteUntil, pendingUntil;
        int travelAnswers, vehicleAnswers;
        readonly List<InteractionPoint> points = new();
        (string action, string target, string label) shown;

        void ShowAction()
        {
            bool any = shown.action != null;
            footer.gameObject.SetActive(any); interaction.gameObject.SetActive(any); prompt.text = shown.label ?? "";
        }

        (string action, string target, string label) Nearby()
        {
            var state = walker?.room?.State;
            if (state?.players == null || !state.players.TryGetValue(walker.selfId, out var me) || me == null) return default;
            if (!string.IsNullOrEmpty(me.vehicle)) return ("leave", me.vehicle, "Araçtan in");
            if (currentZone != me.zone)
            {
                currentZone = me.zone;
                points.Clear();
                foreach (var point in GameConfig.Data.interactions)
                    if (point.zone == currentZone) points.Add(point);
            }
            double best = double.PositiveInfinity;
            (string action, string target, string label) result = default;
            foreach (var point in points)
            {
                double dx = point.x-me.x, dz = point.z-me.z;
                double distance = dx*dx + dz*dz;
                if (distance > point.reach*point.reach || distance >= best) continue;
                best = distance;
                result = (point.action, point.target, point.action switch
                {
                    "garage" => "Araç kirala",
                    "exit" => "Dışarı çık",
                    _ => point.name + " · Gir"
                });
            }
            if (state.vehicles == null) return result;
            foreach (var id in state.vehicles.Keys)
            {
                var car = state.vehicles[id];
                if (car == null || car.zone != me.zone || !string.IsNullOrEmpty(car.driver)) continue;
                var spec = GameConfig.Vehicle(car.model);
                // Distance to the oriented footprint is a hint only. The server checks access and reach.
                var delta = Coordinates.ToUnity(me.x, me.z) - Coordinates.ToUnity(car.x, car.z);
                var local = Quaternion.Euler(0,-Coordinates.VehicleYawToUnity(car.h),0) * delta;
                float dx = Mathf.Max(0, Mathf.Abs(local.x)-spec.width/2);
                float dz = Mathf.Max(0, Mathf.Abs(local.z)-spec.length/2);
                float distance = dx*dx + dz*dz;
                if (distance > GameConfig.Data.boardReach * GameConfig.Data.boardReach || distance >= best) continue;
                best = distance;
                result = ("board", id, spec.name + " · Bin");
            }
            return result;
        }

        bool CanUse() => !TypingInChat && !input.isFocused && shown.action != null &&
            Time.unscaledTime >= pendingUntil && shown == Nearby();

        void Rent(string model)
        {
            if (open != "garage" || shown.action != "garage" || !CanUse()) return;
            pendingUntil = Time.unscaledTime + 5;
            walker.Vehicle("take", model: model, garage: shown.target);
        }

        void Interact()
        {
            if (!CanUse()) return;
            if (shown.action == "garage") { Toggle("garage"); return; }
            pendingUntil = Time.unscaledTime + 5;
            if (shown.action == "leave") walker.Vehicle("leave");
            else if (shown.action == "board") walker.Vehicle("enter", vehicleId: shown.target);
            else walker.Travel(new PortalWay { kind = shown.action, room = shown.target });
        }

        string crossed, crossedZone;
        /// <summary>Walking or driving over the border is the way to the next neighbourhood, as in the web client: asked once, again only after stepping back.</summary>
        void CrossBorder()
        {
            var gates = world != null && !world.IsRoom ? world.Hood?.gates : null;
            var state = walker.room?.State;
            if (gates == null || state?.players == null || !state.players.TryGetValue(walker.selfId, out var me) || me == null || me.zone != world.HoodId) return;
            if (crossedZone != me.zone)
            {
                // Arriving puts us next to the gate back: it counts as just used.
                crossed = crossedZone != null && System.Array.Exists(gates, g => g.to == crossedZone) ? crossedZone : null; crossedZone = me.zone;
            }
            bool driving = walker.Driving; float reach = driving ? 4 : 1.2f, leave = driving ? 6 : 3; bool away = true;
            foreach (var g in gates)
            {
                double dx = g.x - me.x, dz = g.z - me.z, far = System.Math.Sqrt(dx * dx + dz * dz);
                if (far <= leave) away = false;
                if (far >= reach || crossed == g.to || walker.ReadMove() == Vector2.zero) continue;
                crossed = g.to; walker.Travel(new PortalWay { kind = "gate", to = g.to }); return;
            }
            if (away) crossed = null;
        }

        void Answer(string problem)
        {
            pendingUntil = 0;
            interactionNoteUntil = string.IsNullOrEmpty(problem) ? 0 : Time.unscaledTime + 4;
            interactionNote = problem switch
            {
                "FAR" => "Biraz daha yaklaş.",
                "GARAGE_FULL" => "Otoparkta boş yer yok.",
                "VEHICLE_MOVING" => "İnmek için önce dur.",
                "VEHICLE_TAKEN" => "Araca başka biri bindi.",
                "VEHICLE_FOREIGN" => "Bu aracı kullanma iznin yok.",
                "LICENCE_REQUIRED" => "Bu araç için ehliyet gerekiyor.",
                "ROAD_BLOCKED" => "Karşı tarafta yol dolu, biraz bekle.",
                "LOCKED" => "Bu bölge henüz açılmadı.",
                _ => Refusal(problem)
            };
        }

        void UpdateInteractions()
        {
            if (walker == null) return;
            CrossBorder();
            if (travelAnswers != walker.TravelAnswers)
            {
                travelAnswers = walker.TravelAnswers;
                Answer(walker.LastTravelProblem);
            }
            if (vehicleAnswers != walker.VehicleAnswers)
            {
                vehicleAnswers = walker.VehicleAnswers;
                Answer(walker.LastVehicleProblem);
                if (string.IsNullOrEmpty(walker.LastVehicleProblem))
                {
                    if (open == "garage") Show(null);
                    life?.RefreshSoon();
                }
            }
            var next = Nearby();
            if (shown != next)
            {
                shown = next;
                if (open == "garage") Show(null);
                ShowAction();
            }
            interaction.interactable = !TypingInChat && Time.unscaledTime >= pendingUntil;
            if (!TypingInChat && Keyboard.current?.eKey.wasPressedThisFrame == true) Interact();
        }
    }
}
