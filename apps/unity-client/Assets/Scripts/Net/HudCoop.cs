using System;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class CoopView { public string title, hint, readyAt; public int needEach, partners, mine, finished; public long rewardMinor; public bool ready, claimed; }

    /// <summary>The "Ortak" panel: the daily task that needs at least two players to each do their share. The server counts, waits and pays.</summary>
    public partial class HudView
    {
        public string CoopKey { get; private set; }

        void DrawCoop(LifeSummary l)
        {
            bool shown = open == "coop";
            if (life != null) life.WantCoop = shown;
            if (!shown) return;
            var c = life?.Coop;
            var key = c == null || string.IsNullOrEmpty(c.title) ? "none" : c.mine + "/" + c.finished + (c.ready ? "r" : "") + (c.claimed ? "c" : "");
            CoopKey = key;
            if (!Fresh("coop", key, out var card)) return;
            Forget("coop:");
            Heading(card, "Ortak görev");
            if (c == null || string.IsNullOrEmpty(c.title)) { Says(card, "Yükleniyor…"); Done("coop", card); return; }
            Row(card, c.title, small: c.hint);
            Row(card, "Payın", c.mine < c.needEach ? "Koli taşı" : null, c.mine < c.needEach ? () => _ = life.CoopAct("work") : null, "coop:work", small: c.mine + " / " + c.needEach);
            Row(card, "Ortakların", small: c.finished + " oyuncu payını bitirdi (en az " + c.partners + " gerekir)");
            if (c.claimed) Row(card, "Ödül", small: "Aldın: " + Money(c.rewardMinor));
            else if (c.mine >= c.needEach) Row(card, "Ödül " + Money(c.rewardMinor), c.ready ? "Ödülü al" : null, c.ready ? () => _ = life.CoopAct("claim") : null, "coop:claim", small: c.ready ? "Görev tamam." : "Ortağını bekle.");
            Done("coop", card);
        }
    }
}
