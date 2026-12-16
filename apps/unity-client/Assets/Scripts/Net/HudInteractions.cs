using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace ProjectLife.Net
{
    public partial class HudView
    {
        public WalkController walker;
        Transform garage;
        Button interaction;
        Text prompt;
        string currentZone, interactionNote;
        float interactionNoteUntil, pendingUntil;
        int travelAnswers, vehicleAnswers;
        readonly List<InteractionPoint> points = new();
        (string action, string target, string label) shown;

        void BuildInteractions(Font font)
        {
            interaction = Button(canvas.transform, font, "", new Vector2(1,0), new Vector2(-10,12),
                new Vector2(232,38), Interact, "interact");
            prompt = interaction.GetComponentInChildren<Text>();
            interaction.gameObject.SetActive(false);
            var rentals = GameConfig.Data.rentals;
            garage = Panel("Garage", Vector2.one, Vector2.one, new Vector2(-10,-44),
                new Vector2(304, 62 + rentals.Length * 32), new Color(0,0,0,.82f));
            Label(garage, font, "Araç kirala", 15, new Vector2(10,-6), new Vector2(280,23), TextAnchor.MiddleLeft);
            Label(garage, font, "Ücretli araçlara vergi eklenebilir.", 12, new Vector2(10,-29), new Vector2(280,20), TextAnchor.MiddleLeft);
            for (int i=0; i<rentals.Length; i++)
            {
                var rental = rentals[i];
                var price = rental.feeMinor == 0 ? "Ücretsiz" : "₺" + (rental.feeMinor / 100m).ToString("N2", Tr);
                Button(garage, font, rental.name + " · " + price, Vector2.up, new Vector2(10,-52-i*32),
                    new Vector2(284,28), () => Rent(rental.id), "rent:" + rental.id);
            }
            garage.gameObject.SetActive(false);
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
            if (!garage.gameObject.activeSelf || shown.action != "garage" || !CanUse()) return;
            pendingUntil = Time.unscaledTime + 5;
            walker.Vehicle("take", model: model, garage: shown.target);
        }

        void Interact()
        {
            if (!CanUse()) return;
            if (shown.action == "garage") { Toggle(garage); return; }
            pendingUntil = Time.unscaledTime + 5;
            if (shown.action == "leave") walker.Vehicle("leave");
            else if (shown.action == "board") walker.Vehicle("enter", vehicleId: shown.target);
            else walker.Travel(new PortalWay { kind = shown.action, room = shown.target });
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
                "LOCKED" => "Bu bölge henüz açılmadı.",
                _ => Refusal(problem)
            };
        }

        void UpdateInteractions()
        {
            if (walker == null) return;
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
                    garage.gameObject.SetActive(false);
                    life?.RefreshSoon();
                }
            }
            var next = Nearby();
            if (shown != next)
            {
                shown = next;
                garage.gameObject.SetActive(false);
                interaction.gameObject.SetActive(shown.action != null);
                prompt.text = shown.label + " (E)";
            }
            interaction.interactable = !TypingInChat && Time.unscaledTime >= pendingUntil;
            if (!TypingInChat && Keyboard.current?.eKey.wasPressedThisFrame == true) Interact();
        }
    }
}
