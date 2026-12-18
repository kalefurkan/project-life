using System;
using System.Collections.Generic;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class WorkContract { public string employer, position, shift; public long salaryMinor; public int shiftHours; }
    [Serializable] public class WorkShift { public string id; public float worked, passiveHours; public int duties; }
    [Serializable] public class WorkJob { public string profession; }
    [Serializable] public class MiniRound { public string text; public string[] options; }
    [Serializable] public class MiniView { public string type, title, mode; public MiniRound[] rounds; public string[] items, rows, cols; public int size; public int[] cells, notes; }
    [Serializable] public class DutyView { public string id, name, label, zone, readyAt; public int step, stepCount, tries; public bool ready, hasMini; public float x, z; public MiniView mini; }
    [Serializable] public class Criterion { public string name, need, have; public bool ok; }
    [Serializable] public class Pending { public string id, name; }
    [Serializable] public class CareerView { public int rank, performance, shifts; public string mode; public Criterion[] criteria; public Pending pending; }
    [Serializable] public class WorkView { public WorkJob employment; public WorkContract contract; public WorkShift shift; public DutyView duty; public CareerView career; public string[] applicable; public int today, hour; public string[] statuses; }

    /// <summary>
    /// The "İş" panel: the permanent profession, its contract and open shift, and the open posts to apply for. The place, age, documents, hours
    /// and needs are all checked by the server; passive work earns a share of the pay for the time online at the workplace.
    /// </summary>
    public partial class HudView
    {
        public string JobKey { get; private set; }
        readonly List<int> picked = new(); string miniSeen;
        const int JobRows = 10;

        void DrawJob(LifeSummary l)
        {
            bool shown = open == "job";
            if (life != null) life.WantWork = shown;
            if (!shown) return;
            var w = life?.JobState; var rules = GameConfig.Data.professions ?? new ProfessionSpec[0];
            bool employed = w?.employment != null && !string.IsNullOrEmpty(w.employment.profession), shift = employed && w.shift != null && !string.IsNullOrEmpty(w.shift.id);
            var duty = w?.duty != null && !string.IsNullOrEmpty(w.duty.id) ? w.duty : null;
            var mini = duty?.mini != null && !string.IsNullOrEmpty(duty.mini.type) ? duty.mini : null;
            var seen = mini == null ? "" : duty.id + duty.step + "/" + duty.tries + JsonUtility.ToJson(mini);
            if (seen != miniSeen) { miniSeen = seen; picked.Clear(); }
            var dutyKey = duty == null ? "" : "|d" + duty.id + duty.step + (duty.ready ? "r" : "") + "|" + seen.GetHashCode() + "|" + string.Join(".", picked) + "|" + Near(duty);
            var career = w?.career; var careerKey = career == null ? "" : "|c" + career.rank + career.pending?.id + string.Join("", Array.ConvertAll(career.criteria ?? new Criterion[0], c => c.ok ? "1" : "0"));
            var key = w == null ? "none" : (employed ? w.employment.profession + w.contract?.position + (shift ? "s" + Mathf.Round(w.shift.passiveHours * 100) + "d" + w.shift.duties : "") + w.today : "free") + "|" + (world != null ? world.HoodId : "") + dutyKey + careerKey + "|" + (w.applicable?.Length ?? 0);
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
                if (shift) DutyRows(card, w, duty, mini);
                CareerRows(card, w);
                Row(card, "Meslekten ayrıl", "Ayrıl", () => _ = life.WorkCommand("resign"), "job:resign");
                Says(card, "İş yerinde çevrimiçi durdukça vardiya ücretinin %" + Mathf.RoundToInt(GameConfig.Data.passiveFactor * 100) + "'i kadarı görev yapmadan da kazanılır.", 60);
            }
            else
            {
                Says(card, "Başvurular İş Bulma Merkezi'nde yapılır. Sana açık meslekler (belgelerine göre):", 50);
                var list = new List<ProfessionSpec>(rules); list.RemoveAll(r => Array.IndexOf(w.applicable ?? new string[0], r.id) < 0); 
                var documented = list.FindAll(r => r.needsDocs); list.RemoveAll(r => r.needsDocs); list.Sort((a, b) => a.wageStart.CompareTo(b.wageStart));
                list.InsertRange(0, documented);   // what the documents opened comes first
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

        bool Near(DutyView d)
        {
            var state = walker?.room?.State;
            if (state?.players == null || !state.players.TryGetValue(walker.selfId, out var me) || me == null) return false;
            return me.zone == d.zone && Vector2.Distance(new Vector2((float)me.x, (float)me.z), new Vector2(d.x, d.z)) < 1.4f;
        }

        void DutyRows(Card card, WorkView w, DutyView duty, MiniView mini)
        {
            if (duty == null) { Row(card, "Görev", "Görev al", () => _ = life.WorkCommand("start_duty"), "job:duty", small: "Bugün tamamlanan: " + w.today); return; }
            var id = duty.id; int step = duty.step;
            bool near = Near(duty);
            Row(card, duty.name + " (" + (step + 1) + "/" + duty.stepCount + ")", "Görevi bırak", () => _ = life.CancelDuty(id), "job:cancel", small: duty.label);
            if (!duty.ready) { Says(card, "Hazırlanıyor…"); return; }
            if (!near) { Says(card, "Bu adım için işaretli noktaya git (" + Mathf.RoundToInt(duty.x) + ", " + Mathf.RoundToInt(duty.z) + ").", 40); return; }
            if (mini == null)
            {
                if (duty.hasMini) Row(card, "Bu adımda bir ustalık işi var", "Başla", () => _ = life.OpenMini(id), "job:mini");
                else Row(card, duty.label, "Yap", () => _ = life.DoStep(id, step, null), "job:step");
                return;
            }
            Says(card, mini.title + (duty.tries > 0 ? "  (yanlış cevap, yeni soru)" : ""), 46);
            MiniRows(card, duty, mini);
        }

        void MiniRows(Card card, DutyView duty, MiniView m)
        {
            var id = duty.id; int step = duty.step;
            void Send() { var answer = picked.ToArray(); picked.Clear(); _ = life.DoStep(id, step, answer); }
            void Pick(int i) { picked.Add(i); }
            if (m.type == "pick")
            {
                int round = picked.Count; if (round >= m.rounds.Length) return;
                Says(card, m.rounds[round].text, 60);
                for (int i = 0; i < m.rounds[round].options.Length; i++)
                {
                    int choice = i; bool last = round == m.rounds.Length - 1;
                    Row(card, m.rounds[round].options[i], "Seç", () => { Pick(choice); if (last) Send(); }, "job:pick:" + i);
                }
            }
            else if (m.type == "order")
            {
                Says(card, "Sırayla dokun: " + picked.Count + " / " + m.items.Length);
                for (int i = 0; i < m.items.Length; i++)
                {
                    int choice = i; if (picked.Contains(i)) continue;
                    Row(card, m.items[i], "Sırada", () => { Pick(choice); if (picked.Count == m.items.Length) Send(); }, "job:order:" + i);
                }
            }
            else if (m.type == "grid")
            {
                bool find = m.mode == "find";
                Says(card, find ? "Adresin karesine dokun." : (m.mode == "copy" ? "Aynı kareleri işaretle: " : "Numara sırasıyla dokun: ") + picked.Count + " / " + m.cells.Length);
                for (int cell = 0; cell < m.size * m.size; cell++)
                {
                    int c = cell, col = cell % m.size, row = cell / m.size; int at = Array.IndexOf(m.cells, cell);
                    string mark = picked.Contains(cell) ? "✓" : at < 0 ? "·" : m.mode == "copy" ? "■" : (at + 1).ToString();
                    float wd = (card.width - 40f) / m.size;
                    Press(card.content, mark, 20 + col * wd, card.y + row * 42, wd - 6, 38, () => { if (find) { Pick(c); Send(); } else if (!picked.Contains(c)) { Pick(c); if (picked.Count == m.cells.Length) Send(); } }, "job:cell:" + c, false);
                }
                card.y += m.size * 42 + 8;
                if (find) Says(card, "Satırlar: " + string.Join(", ", m.rows) + " · sütunlar: " + string.Join(", ", m.cols), 60);
            }
            else if (m.type == "cash")
            {
                int sum = 0; foreach (var n in picked) sum += n;
                Says(card, "Hazırlanan: ₺" + sum);
                foreach (var note in m.notes) { int n = note; Row(card, "₺" + n, "Ekle", () => Pick(n), "job:note:" + n); }
                Row(card, "Para üstü", "Ver", Send, "job:pay");
            }
        }

        void CareerRows(Card card, WorkView w)
        {
            var c = w.career; if (c?.criteria == null || c.criteria.Length == 0) return;
            var lines = string.Join("\n", Array.ConvertAll(c.criteria, k => (k.ok ? "✓ " : "• ") + k.name + ": " + k.have + " / " + k.need));
            Says(card, "Sıradaki unvan için:\n" + lines, 22 + 20 * c.criteria.Length);
            if (c.pending != null && !string.IsNullOrEmpty(c.pending.id)) Row(card, "Terfi başvurusu: " + c.pending.name, "Geri çek", () => _ = life.WorkCommand("withdraw_promotion"), "job:withdraw");
            else if (c.mode == "employer" && Array.TrueForAll(c.criteria, k => k.ok)) Row(card, "Terfi", "Başvur", () => _ = life.WorkCommand("promote"), "job:promote");
        }
    }
}
