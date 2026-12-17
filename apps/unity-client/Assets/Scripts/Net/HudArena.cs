using System;
using UnityEngine;

namespace ProjectLife.Net
{
    [Serializable] public class ArenaMatch { public string id, status, opponent, strikeAt; public int myHp, theirHp; }
    [Serializable] public class ArenaOpen { public string id, name; }
    [Serializable] public class ArenaLast { public bool won; public string opponent, at; }
    [Serializable] public class ArenaView { public bool eligible; public string reason, recoveringUntil; public ArenaMatch mine; public ArenaOpen[] open; public ArenaLast last; public long rewardMinor; public int recoverySeconds, hp; }

    /// <summary>The "Arena" panel: a voluntary duel between adults. The server paces and rolls every strike; nobody loses money, the loser only rests for a while.</summary>
    public partial class HudView
    {
        public string ArenaKey { get; private set; }

        void DrawArena(LifeSummary l)
        {
            bool shown = open == "arena";
            if (life != null) life.WantArena = shown;
            if (!shown) return;
            var a = life?.Arena; bool inMatch = a?.mine != null && !string.IsNullOrEmpty(a.mine.id);
            var key = a == null ? "none" : (inMatch ? a.mine.status + a.mine.myHp + "/" + a.mine.theirHp + a.mine.opponent : "free") + "|" + a.reason + "|" + (a.open?.Length ?? 0) + (a.open != null && a.open.Length > 0 ? a.open[0].id : "") + (a.last != null && !string.IsNullOrEmpty(a.last.opponent) ? a.last.at : "");
            ArenaKey = key;
            if (!Fresh("arena", key, out var card)) return;
            Forget("arena:");
            Heading(card, "Arena");
            if (a == null) { Says(card, "Yükleniyor…"); Done("arena", card); return; }
            Says(card, "Gönüllü düello, yalnız 18+. Paran kaybolmaz; kaybeden " + a.recoverySeconds + " sn dinlenir, kazanan " + Money(a.rewardMinor) + " alır.", 60);
            if (inMatch)
            {
                var m = a.mine;
                if (m.status == "waiting")
                {
                    Row(card, "Rakip bekleniyor", "Vazgeç", () => _ = life.ArenaAct("cancel"), "arena:cancel", small: "Maçını biri kabul edince başlar.");
                }
                else
                {
                    Row(card, "Rakip: " + m.opponent, small: "Canın " + m.myHp + " / " + a.hp + " · rakibin " + m.theirHp + " / " + a.hp);
                    Row(card, "Vuruş", "Vur", () => _ = life.ArenaAct("strike"), "arena:strike", small: "Hasarı sunucu belirler; vuruşlar arasında kısa bekleme var.");
                    Row(card, "Teslim ol", "Teslim", () => _ = life.ArenaAct("yield"), "arena:yield");
                }
            }
            else if (!a.eligible)
            {
                Row(card, "Şu an giremezsin", small: a.reason == "RECOVERING" ? "Dinleniyorsun." : a.reason == "ARENA_ADULTS_ONLY" ? "Arena 18 yaş ve üzeri içindir." : a.reason);
            }
            else
            {
                Row(card, "Maç aç", "Aç", () => _ = life.ArenaAct("open"), "arena:open", small: "Bir rakip kabul edene kadar beklersin.");
                foreach (var o in a.open ?? new ArenaOpen[0]) { var id = o.id; Row(card, o.name, "Kabul et", () => _ = life.ArenaAccept(id), "arena:accept:" + id, small: "Açık maç"); }
            }
            if (a.last != null && !string.IsNullOrEmpty(a.last.opponent)) Row(card, "Son maç", small: (a.last.won ? "Kazandın: " : "Kaybettin: ") + a.last.opponent);
            Done("arena", card);
        }
    }
}
