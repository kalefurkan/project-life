using System;
using System.Collections.Generic;
using System.Text;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// The "Vardiya" panel: the five small trades (market shelving and price checks, courier, barber, building site, office). It shows
    /// what the server says is open and sends one request per tap; place, order, time and pay are all decided by the server.
    /// </summary>
    public partial class HudView
    {
        /// <summary>The panel is shown in the market, in a room of a trade, or outdoors (courier, building site).</summary>
        string TradePlace => world != null && world.IsRoom ? world.HoodId : "street";
        public string TradeKey { get; private set; }
        GameObject beacon; Vector2? beaconAt;
        public bool BeaconShown => beacon != null && beacon.activeSelf;
        public Vector2? BeaconAt => beaconAt;

        static (float x, float z)? Me(WalkController walker)
        {
            var state = walker?.room?.State;
            if (state?.players == null || !state.players.TryGetValue(walker.selfId, out var me) || me == null) return null;
            return ((float)me.x, (float)me.z);
        }

        void DrawTrades(LifeSummary l)
        {
            string place = TradePlace;
            var sb = new StringBuilder(place); sb.Append(':').Append(ShopAvailable);
            var s = l.marketShift; var c = l.courierDelivery; var b = l.barberService; var k = l.constructionJob; var o = l.officeShift;
            if (s != null && !string.IsNullOrEmpty(s.id)) sb.Append("|m").Append(s.id).Append(s.placed).Append(s.task);
            if (c != null && !string.IsNullOrEmpty(c.id)) sb.Append("|c").Append(c.id).Append(world?.HoodId);
            if (b != null && !string.IsNullOrEmpty(b.id)) sb.Append("|b").Append(b.id).Append(b.styleSelected).Append(b.completedSteps);
            if (k != null && !string.IsNullOrEmpty(k.id)) sb.Append("|k").Append(k.id).Append(k.placed).Append(string.IsNullOrEmpty(k.carryReadyAt) ? 0 : 1);
            if (o != null && !string.IsNullOrEmpty(o.id)) sb.Append("|o").Append(o.id).Append(o.completed);
            TradeKey = sb.ToString();
            Beacon(c, k);
            if (!Fresh("shift", TradeKey, out var card)) return;
            Forget("work:"); Forget("price:"); Forget("courier:"); Forget("barber:"); Forget("build:"); Forget("office:");
            Heading(card, "Vardiya");
            bool marketOpen = s != null && !string.IsNullOrEmpty(s.id) && s.stock != null && s.stock.Length > 0;
            bool courierOpen = c != null && !string.IsNullOrEmpty(c.id), barberOpen = b != null && !string.IsNullOrEmpty(b.id), siteOpen = k != null && !string.IsNullOrEmpty(k.id), officeOpen = o != null && !string.IsNullOrEmpty(o.id);
            if (marketOpen) MarketOpen(card, s);
            else if (courierOpen) CourierOpen(card, c);
            else if (barberOpen) BarberOpen(card, b);
            else if (siteOpen) SiteOpen(card, k);
            else if (officeOpen) OfficeOpen(card, o);
            else Offers(card, place);
            Done("shift", card);
        }

        void Offers(Card c, string place)
        {
            var rules = GameConfig.Data.trades;
            if (place == "market")
            {
                Says(c, "Kolileri doğru rafa diz ya da etiketleri kontrol et.", 24); c.y += 4;
                Press(c.content, "Raf düzenle", 20, c.y, c.width - 40, Touch, () => _ = life.StartShelving(), "work:start", true); c.y += Touch + 8;
                Press(c.content, "Fiyat etiketi kontrolü", 20, c.y, c.width - 40, Touch, () => _ = life.StartPriceCheck(), "price:start", false); c.y += Touch + 8;
                Press(c.content, "Kurye işi al", 20, c.y, c.width - 40, Touch, () => _ = life.AcceptDelivery(), "courier:accept", false); c.y += Touch + 8;
            }
            else if (place == "barber") { Says(c, "Müşterinin istediği kesimi yap.", 24); c.y += 4; Press(c.content, "Müşteri al", 20, c.y, c.width - 40, Touch, () => _ = life.AcceptHaircut(), "barber:accept", true); c.y += Touch + 8; }
            else if (place == "office")
            {
                Says(c, "Belgeleri doğru klasöre dağıt.", 24); c.y += 4;
                foreach (var task in rules.office.tasks) { var id = task.id; Press(c.content, task.name, 20, c.y, c.width - 40, Touch, () => _ = life.StartOffice(id), "office:start:" + id, true, 15); c.y += Touch + 8; }
            }
            else if (place == "street")
            {
                Says(c, "Şantiye işi: önce depoya (mavi ışık) git, orada başla; malzemeyi şantiyeye taşı.", 44); c.y += 4;
                Press(c.content, "Şantiye işine başla", 20, c.y, c.width - 40, Touch, () => _ = life.StartConstruction(), "build:start", true); c.y += Touch + 8;
                Says(c, "Diğer işler: market (raf, etiket, kurye), berber ve ofis içinde başlar.", 40);
            }
            else Says(c, "Bu yerde vardiya yok. Market, berber, ofis ya da sokaktaki şantiye işlerine bak.", 60);
        }

        void MarketOpen(Card c, MarketShiftSummary s)
        {
            bool prices = s.task == "price_check";
            Row(c, (prices ? "Etiketleri kontrol et · " : "Rafları doldur · ") + s.placed + " / " + s.stock.Length);
            if (s.placed < s.stock.Length)
            {
                var sku = s.stock[s.placed];
                if (prices)
                {
                    Says(c, GameConfig.ProductName(sku) + " etiketi hangisi? Listeden bak:", 24);
                    if (s.priceCatalog != null) foreach (var e in s.priceCatalog) Says(c, GameConfig.ProductName(e.sku) + " · " + Money(e.priceMinor), 22);
                    if (s.priceChoices != null)
                    {
                        float w = (c.width - 40 - (s.priceChoices.Length - 1) * 8) / Mathf.Max(1, s.priceChoices.Length);
                        for (int i = 0; i < s.priceChoices.Length; i++) { long price = s.priceChoices[i]; Press(c.content, Money(price), 20 + i * (w + 8), c.y, w, Touch, () => _ = life.CheckPrice(s.id, sku, price), "price:" + price, false, 14); }
                        c.y += Touch + 8;
                    }
                }
                else
                {
                    Says(c, GameConfig.ProductName(sku) + " kolisi hangi rafa?");
                    var shelves = GameConfig.Data.shelves; float w = (c.width - 40 - (shelves.Length - 1) * 8) / shelves.Length;
                    for (int i = 0; i < shelves.Length; i++) { var shelf = shelves[i]; Press(c.content, shelf.name, 20 + i * (w + 8), c.y, w, Touch, () => _ = life.PlaceStock(s.id, sku, shelf.id), "work:" + shelf.id, false, 14); }
                    c.y += Touch + 8;
                }
            }
            else { Press(c.content, "Vardiyayı bitir", 20, c.y, c.width - 40, Touch, () => _ = life.FinishWork(s.id), "work:finish", true); c.y += Touch + 8; }
        }

        string DestinationName(CourierDeliverySummary d)
        {
            if (world?.Hood?.courier != null && world.HoodId == d.hood) foreach (var stop in world.Hood.courier) if (stop.id == d.destinationId) return stop.name;
            return d.destinationId;
        }

        void CourierOpen(Card c, CourierDeliverySummary d)
        {
            Row(c, "Teslimat · " + DestinationName(d), small: world != null && world.HoodId == d.hood ? "Yeşil ışığa git, sonra teslim et." : "Kolinin adresi başka bir mahallede.");
            Press(c.content, "Teslim et", 20, c.y, c.width - 40, Touch, () => _ = life.FinishDelivery(d.id, d.destinationId), "courier:finish", true); c.y += Touch + 8;
        }

        void BarberOpen(Card c, BarberServiceSummary b)
        {
            var style = Array.Find(GameConfig.Data.trades.barber.styles, x => x.id == b.styleId);
            Row(c, "Müşteri · " + (style?.customer ?? "?"), small: style != null ? "\"" + style.brief + "\"" : null);
            if (!b.styleSelected)
            {
                Says(c, "Hangi kesimi istiyor?", 24);
                foreach (var st in GameConfig.Data.trades.barber.styles) { var id = st.id; Press(c.content, st.name, 20, c.y, c.width - 40, Touch, () => _ = life.ChooseHaircut(b.id, id), "barber:style:" + id, false, 15); c.y += Touch + 6; }
                return;
            }
            int total = b.steps?.Length ?? 0;
            if (b.completedSteps < total)
            {
                Says(c, "Adım " + (b.completedSteps + 1) + " / " + total + ": hangi alet? İpucu: " + Instruction(b.steps[b.completedSteps]), 48);
                var tools = GameConfig.Data.trades.barber.tools; float w = (c.width - 40 - (tools.Length - 1) * 8) / tools.Length;
                for (int i = 0; i < tools.Length; i++) { var id = tools[i].id; Press(c.content, tools[i].name, 20 + i * (w + 8), c.y, w, Touch, () => _ = life.CutHair(b.id, id), "barber:tool:" + id, false, 14); }
                c.y += Touch + 8;
            }
            else { Press(c.content, "Kesimi bitir", 20, c.y, c.width - 40, Touch, () => _ = life.FinishHaircut(b.id), "barber:finish", true); c.y += Touch + 8; }
        }
        static string Instruction(string tool) { foreach (var t in GameConfig.Data.trades.barber.tools) if (t.id == tool) return t.instruction; return ""; }

        void SiteOpen(Card c, ConstructionJobSummary k)
        {
            int total = k.materials?.Length ?? 0; bool carrying = !string.IsNullOrEmpty(k.carryReadyAt);
            string material = k.placed < total ? MaterialName(k.materials[k.placed]) : "";
            Row(c, "Malzeme taşı · " + k.placed + " / " + total, small: carrying ? material + " elinde, şantiyeye (mavi ışık) götür." : material + ": depodan (mavi ışık) al.");
            if (!carrying) Press(c.content, "Depodan al", 20, c.y, c.width - 40, Touch, () => _ = life.PickMaterial(k.id, k.materials[k.placed]), "build:pick", true);
            else Press(c.content, "Şantiyeye koy", 20, c.y, c.width - 40, Touch, () => _ = life.PlaceMaterial(k.id, k.materials[k.placed]), "build:place", true);
            c.y += Touch + 8;
        }
        static string MaterialName(string id) { foreach (var m in GameConfig.Data.trades.construction.materials) if (m.id == id) return m.name; return id; }

        static readonly string[] Folders = { "finance", "human-resources", "administration", "timekeeping", "personnel" };
        void OfficeOpen(Card c, OfficeShiftSummary o)
        {
            int total = o.documents?.Length ?? 0;
            Row(c, "Evrak dağıtımı · " + o.completed + " / " + total);
            if (o.completed < total)
            {
                var doc = Array.Find(GameConfig.Data.trades.office.documents, d => d.id == o.documents[o.completed]);
                Says(c, (doc?.name ?? o.documents[o.completed]) + " hangi klasöre?", 24);
                foreach (var folder in Folders)
                {
                    var name = Array.Find(GameConfig.Data.trades.office.documents, d => d.folder == folder)?.folderName ?? folder; var f = folder;
                    Press(c.content, name, 20, c.y, c.width - 40, Touch, () => _ = life.ProcessDocument(o.id, o.documents[o.completed], f), "office:doc:" + f, false, 15); c.y += Touch + 6;
                }
            }
            else { Press(c.content, "Vardiyayı bitir", 20, c.y, c.width - 40, Touch, () => _ = life.FinishOffice(o.id), "office:finish", true); c.y += Touch + 8; }
        }

        /// <summary>A light column at the place the open job asks for: the address of a parcel, or the depot and the building site.</summary>
        void Beacon(CourierDeliverySummary c, ConstructionJobSummary k)
        {
            Vector2? target = null; Color colour = WorldArt.Hex("43c59e");
            var hood = world?.Hood;
            if (hood != null && !world.IsRoom)
            {
                if (c != null && !string.IsNullOrEmpty(c.id) && world.HoodId == c.hood && hood.courier != null) foreach (var stop in hood.courier) if (stop.id == c.destinationId) target = new Vector2(stop.x, stop.z);
                if (k != null && !string.IsNullOrEmpty(k.id) && world.HoodId == k.hood && hood.site != null)
                { bool carrying = !string.IsNullOrEmpty(k.carryReadyAt); var point = carrying ? hood.site.staging : hood.site.depot; target = new Vector2(point.x, point.z); colour = WorldArt.Hex("5aa9e6"); }
            }
            // Without a job the depot light shows while the panel is open outdoors: the job can only be taken there.
            if (target == null && hood != null && !world.IsRoom && hood.site != null && open == "shift" && !(k != null && !string.IsNullOrEmpty(k.id)) && !(c != null && !string.IsNullOrEmpty(c.id)))
            { target = new Vector2(hood.site.depot.x, hood.site.depot.z); colour = WorldArt.Hex("5aa9e6"); }
            beaconAt = target;
            if (target == null) { if (beacon != null) beacon.SetActive(false); return; }
            if (beacon == null)
            {
                beacon = GameObject.CreatePrimitive(PrimitiveType.Cylinder); beacon.name = "Trade beacon"; Destroy(beacon.GetComponent<Collider>());
                beacon.transform.localScale = new Vector3(.9f, 3f, .9f);
            }
            beacon.GetComponent<Renderer>().sharedMaterial = WorldArt.Make("beacon_" + ColorUtility.ToHtmlStringRGB(colour), WithAlpha(colour, 1f), .1f);
            beacon.transform.position = Coordinates.ToUnity(target.Value.x, target.Value.y, world.HeightAt(target.Value.x, target.Value.y) + 3f); beacon.SetActive(true);
        }
    }
}
