using System;
using System.Collections.Generic;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class WorkContract { public string employer, position, shift; public long salaryMinor; public int shiftHours; }
    [Serializable] public class WorkShift { public string id; public float worked, passiveHours; public int duties; }
    [Serializable] public class WorkJob { public string profession; }
    [Serializable] public class WorkView { public WorkJob employment; public WorkContract contract; public WorkShift shift; public int today, hour; public string[] statuses; }

    /// <summary>
    /// The "İş" panel: the permanent profession, its contract and open shift, and the open posts to apply for. The place, age, documents, hours
    /// and needs are all checked by the server; passive work earns a share of the pay for the time online at the workplace.
    /// </summary>
    public partial class HudView
    {
        public string JobKey { get; private set; }
        const int JobRows = 10;

        void DrawJob(LifeSummary l)
        {
            bool shown = open == "job";
            if (life != null) life.WantWork = shown;
            if (!shown) return;
            var w = life?.JobState; var rules = GameConfig.Data.professions ?? new ProfessionSpec[0];
            bool employed = w?.employment != null && !string.IsNullOrEmpty(w.employment.profession), shift = employed && w.shift != null && !string.IsNullOrEmpty(w.shift.id);
            var key = w == null ? "none" : (employed ? w.employment.profession + w.contract?.position + (shift ? "s" + Mathf.Round(w.shift.passiveHours * 100) + "d" + w.shift.duties : "") + w.today : "free") + "|" + (world != null ? world.HoodId : "");
            JobKey = key;
            if (!Fresh("job", key, out var card)) return;
            Forget("job:");
            Heading(card, "İş");
            if (w == null) { Says(card, "Yükleniyor…"); Done("job", card); return; }
            if (employed)
            {
                var c = w.contract; var spec = Array.Find(rules, r => r.id == w.employment.profession);
                Row(card, c?.position ?? spec?.name ?? w.employment.profession, small: (c?.employer ?? "") + " · günlük " + Money(c?.salaryMinor ?? 0) + " · " + (spec?.hours ?? c?.shift));
                if (shift)
                {
                    string passive = w.shift.passiveHours.ToString("0.00");
                    Row(card, "Vardiya açık", "Vardiyayı bitir", () => _ = life.WorkCommand("end_shift"), "job:end", small: "Pasif çalışma: " + passive + " saat · görev " + w.shift.duties);
                }
                else Row(card, "Vardiya", "Vardiyayı başlat", () => _ = life.WorkCommand("start_shift"), "job:start", small: "İş yerinde ol; çalışma saatinde başlar.");
                Row(card, "Meslekten ayrıl", "Ayrıl", () => _ = life.WorkCommand("resign"), "job:resign");
                Says(card, "İş yerinde çevrimiçi durdukça vardiya ücretinin %" + Mathf.RoundToInt(GameConfig.Data.passiveFactor * 100) + "'i kadarı görev yapmadan da kazanılır.", 60);
            }
            else
            {
                Says(card, "Başvurular İş Bulma Merkezi'nde yapılır. Belgesiz girilebilen açık meslekler:", 50);
                var list = new List<ProfessionSpec>(rules); list.RemoveAll(r => r.needsDocs); list.Sort((a, b) => a.wageStart.CompareTo(b.wageStart));
                int n = 0;
                foreach (var r in list)
                {
                    if (n++ >= JobRows) break;
                    var id = r.id;
                    Row(card, r.name, "Başvur", () => _ = life.Apply(id), "job:apply:" + id, small: "günlük " + Money(r.wageStart) + "–" + Money(r.wageMax) + " · " + r.hours + " · " + r.minAge + "+ yaş");
                }
            }
            Done("job", card);
        }
    }
}
