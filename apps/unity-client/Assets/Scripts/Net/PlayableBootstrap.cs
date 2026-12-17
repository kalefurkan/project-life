using System;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>Put on one object of a scene: logs in to a local server, joins the city and makes it walkable.</summary>
    public class PlayableBootstrap : MonoBehaviour
    {
        public string api = "http://127.0.0.1:4311";
        public string roomEndpoint = "ws://127.0.0.1:4312";
        public string characterName = "Unity Oyuncu";
        public WorldImporter world; public CityView view; public WalkController walker; public FollowCamera follow; public OldHoodProperties owned; public LifeClient life; public ChatClient chat; public HudView hud; public TrafficView traffic;
        public string status = "connecting";

        /// <summary>The local test login (development servers only); tests open a second session of it.</summary>
        public LocalLogin.Result Login;
        async void Start()
        {
            try
            {
                // Development only: another local server can be named without editing the scene (LocalLogin still refuses other hosts).
                api = Environment.GetEnvironmentVariable("PL_API") ?? api;
                roomEndpoint = Environment.GetEnvironmentVariable("PL_ROOM") ?? roomEndpoint;
                var r = await LocalLogin.RegisterAndJoin(api, roomEndpoint, characterName); Login = r;
                view = gameObject.AddComponent<CityView>(); view.Attach(r.Room, r.CharacterId);
                walker = gameObject.AddComponent<WalkController>(); walker.room = r.Room; walker.selfId = r.CharacterId; view.walker = walker;
                var cam = Camera.main != null ? Camera.main : new GameObject("Main Camera", typeof(Camera)).GetComponent<Camera>();
                cam.tag = "MainCamera"; follow = cam.gameObject.AddComponent<FollowCamera>();
                life = gameObject.AddComponent<LifeClient>(); life.http = r.Http; life.api = r.Api; life.room = r.Room;
                chat = gameObject.AddComponent<ChatClient>(); chat.room = r.Room;
                hud = gameObject.AddComponent<HudView>(); hud.walker = walker; hud.life = life; hud.chat = chat; hud.Build(cam);
                hud.inMarket = () => world != null && world.IsRoom && world.HoodId == "market";
                world = gameObject.AddComponent<WorldImporter>(); view.world = world; hud.world = world;
                follow.world = world;
                plots = gameObject.AddComponent<PlotView>(); plots.world = world; plots.http = r.Http; plots.api = r.Api;
                owned = gameObject.AddComponent<OldHoodProperties>(); owned.world = world; owned.http = r.Http; owned.api = r.Api; hud.owned = owned;
                traffic = gameObject.AddComponent<TrafficView>(); traffic.world = world;
                gameObject.AddComponent<StreetPeople>().world = world;
                light = gameObject.AddComponent<DayLight>(); light.world = world; light.cam = cam;
                sound = gameObject.AddComponent<CitySound>(); sound.world = world; sound.bodies = view.Bodies; sound.walker = walker; sound.selfId = r.CharacterId;
                status = "playing";
            }
            catch (Exception e) { status = "error: " + e.Message; Debug.LogError(status); }
        }

        public PlotView plots; public new DayLight light; public CitySound sound;
        void OnDestroy() { _ = walker?.room?.Leave(); }   // leave the street at once instead of lingering for the reconnect window

        /// <summary>Tests only: look at another place without the world snapping back to where the character stands.</summary>
        public bool Detached;

        void Update()
        {
            if (!Detached && world != null && walker?.room?.State?.players != null && walker.room.State.players.TryGetValue(walker.selfId, out var me) && me != null && me.zone != world.HoodId)
            {
                if (world.HasHood(me.zone)) world.LoadHood(me.zone); else if (world.HasRoom(me.zone)) world.LoadRoom(me.zone); else world.Clear();   // outdoors: that place; inside: the room; unknown: nothing
            }
            if (world != null && world.HoodId != null && !world.IsRoom && walker?.room?.State?.players != null && walker.room.State.players.TryGetValue(walker.selfId, out var here) && here != null && here.zone == world.HoodId)
            {
                // On foot the predicted spot is the freshest; in a vehicle the server's.
                var (sx, sz) = walker.PredictedPosition is Vector3 own ? Coordinates.ToServer(own) : (here.x, here.z);
                world.LoadAround(sx, sz, 2);
            }
            if (follow != null && follow.target == null && view != null)
                foreach (var b in view.Bodies) if (b.Key == walker.selfId) follow.target = light.focus = b.Value.transform;
        }
    }
}
