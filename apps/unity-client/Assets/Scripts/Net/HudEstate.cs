using System;
using System.Collections.Generic;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// The "Mülk" panel: the properties of the place the character is in, who owns them, how far they are developed and the open project
    /// for level 4 or 5. The owner develops (levels 1-3) or opens a project; anybody can pay into an open project. The server decides all of it.
    /// </summary>
    public partial class HudView
    {
        public OldHoodProperties owned;
        public string EstateKey { get; private set; }
        const long Instalment = 5000;   // what one tap pays into a project, ₺50

        static readonly Dictionary<string, string> PropertyNames = new()
        {
            ["apartment"] = "Daire", ["house"] = "Müstakil ev", ["villa"] = "Villa", ["residence"] = "Rezidans", ["office"] = "Ofis", ["shop"] = "Dükkân", ["market"] = "Market",
            ["restaurant"] = "Restoran", ["depot"] = "Depo", ["factory"] = "Fabrika", ["hotel"] = "Otel", ["business_center"] = "İş merkezi", ["farmland"] = "Tarım arazisi", ["land"] = "Arsa",
        };

        void DrawEstate(LifeSummary l)
        {
            if (open != "estate" || owned == null) return;
            var rows = new List<OldHoodProperties.Entry>(owned.Known.Values);
            rows.RemoveAll(e => e.type == "land" && !e.mine);   // empty city plots are not listed
            rows.Sort((a, b) => { int x = (a.mine || a.upgrade?.targetLevel > 0 ? 0 : 1) - (b.mine || b.upgrade?.targetLevel > 0 ? 0 : 1); return x != 0 ? x : string.CompareOrdinal(a.id, b.id); });   // yours and open projects first
            var key = (world != null ? world.HoodId : "") + "|" + string.Join(",", rows.ConvertAll(e => e.id + e.development + e.owner + e.mine + e.upgrade?.fundedMinor + e.upgrade?.targetLevel + e.upgrade?.contributors));
            EstateKey = key;
            if (!Fresh("estate", key, out var card)) return;
            Forget("estate:");
            Heading(card, "Mülk");
            if (rows.Count == 0) Says(card, owned.Fetches == 0 ? "Yükleniyor…" : "Burada tapulu mülk yok.", 40);
            foreach (var e in rows)
            {
                var id = e.id; string name = PropertyNames.TryGetValue(e.type, out var n) ? n : e.type;
                string who = e.mine ? "Senin" : e.cityOwned ? "Belediye" : e.owner;
                string small = who + " · seviye " + e.development + " / 5" + (e.upgrade != null && e.upgrade.targetLevel > 0
                    ? " · proje: " + Money(e.upgrade.fundedMinor) + " / " + Money(e.upgrade.requiredMinor) + " (" + e.upgrade.contributors + " kişi)" : "");
                bool project = e.upgrade != null && e.upgrade.targetLevel > 0;
                if (project)
                {
                    long left = e.upgrade.requiredMinor - e.upgrade.fundedMinor;
                    Row(c: card, text: name, button: "Katkı · " + Money(Math.Min(Instalment, left)), act: () => _ = life.FundUpgrade(id, Math.Min(Instalment, left)), key: "estate:fund:" + id, small: small);
                }
                else if (e.mine && e.development < 3) Row(card, name, "Geliştir", () => _ = life.Develop(id), "estate:develop:" + id, small: small);
                else if (e.mine && e.development < 5) Row(card, name, "Proje başlat", () => _ = life.StartUpgrade(id), "estate:start:" + id, small: small);
                else Row(card, name, small: small);
            }
            Done("estate", card);
        }
    }
}
