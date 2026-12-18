using System;
using System.Net.Http;
using System.Threading.Tasks;
using Colyseus;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>Keeps the wallet and the nine needs up to date: read from GET /api/life at start, every few seconds and whenever the room says "needs". Read-only; all changes happen on the server.</summary>
    public class LifeClient : MonoBehaviour
    {
        public HttpClient http; public string api; public Room<CityState> room;
        public float pollSeconds = 15f;
        public LifeSummary Current { get; private set; }
        public int Refreshes { get; private set; }
        public string Error { get; private set; }
        public GoalState Goals { get; private set; }
        /// <summary>Courses, lesson and exam of the character; read only while the education panel is open.</summary>
        public EducationView Education { get; private set; }
        bool wantEducation; public bool WantEducation { get => wantEducation; set { if (value && !wantEducation) dirty = true; wantEducation = value; } }
        public WorkView JobState { get; private set; }
        bool wantWork; public bool WantWork { get => wantWork; set { if (value && !wantWork) dirty = true; wantWork = value; } }
        public CoopView Coop { get; private set; }
        bool wantCoop; public bool WantCoop { get => wantCoop; set { if (value && !wantCoop) dirty = true; wantCoop = value; } }
        public ArenaView Arena { get; private set; }
        bool wantArena; public bool WantArena { get => wantArena; set { if (value && !wantArena) dirty = true; wantArena = value; } }
        /// <summary>The server's refusal code of the last action, or null.</summary>
        public string ActionError { get; private set; }
        public bool Acting { get; private set; }
        float asked; bool busy, dirty = true, subscribed;

        async Task Refresh()
        {
            if (busy) return;
            busy = true;
            try
            {
                var json = await http.GetStringAsync(api + "/api/life");
                Current = JsonUtility.FromJson<LifeSummary>(json);
                Goals = JsonUtility.FromJson<GoalState>(await http.GetStringAsync(api + "/api/goals"));
                if (WantEducation) Education = JsonUtility.FromJson<EducationView>(await http.GetStringAsync(api + "/api/education"));
                if (WantWork) JobState = JsonUtility.FromJson<WorkView>(await http.GetStringAsync(api + "/api/work"));
                if (WantCoop) Coop = JsonUtility.FromJson<CoopView>(await http.GetStringAsync(api + "/api/coop"));
                if (WantArena) Arena = JsonUtility.FromJson<ArenaView>(await http.GetStringAsync(api + "/api/arena"));
                Refreshes++; Error = null;
            }
            catch (Exception e) { Error = e.Message; }
            finally { busy = false; }
        }

        void Update()
        {
            if (http == null) return;
            if (!subscribed && room != null) { subscribed = true; room.OnMessage<object>("needs", _ => dirty = true); }
            // A request made while an answer is under way waits for its turn: that answer may be older than the change.
            // a duel or a shared task changes under you: look more often while its panel is open
            // How often to look depends on what is shown now: a duel or a duty changes within seconds, the rest rarely.
            float every = WantArena || WantWork && !string.IsNullOrEmpty(JobState?.duty?.id) ? 2f : WantCoop ? 5f : pollSeconds;
            if (!busy && (dirty || Time.realtimeSinceStartup >= asked + every)) { dirty = false; asked = Time.realtimeSinceStartup; _ = Refresh(); }
        }

        public void RefreshSoon() => dirty = true;

        /// <summary>Eat or drink one item. The server checks and applies it; a fresh request id makes a repeat harmless.</summary>
        public async Task<bool> Consume(string sku)
        {
            if (!await Act("/api/life/action", "{\"requestId\":\"" + Guid.NewGuid() + "\",\"kind\":\"consume\",\"sku\":\"" + sku + "\"}")) return false;
            _ = Show(sku is "water" or "tea" or "coffee" ? "drink" : "eat", 3f);
            return true;
        }

        int shows;
        /// <summary>Lets everybody see a movement for a moment. Nothing is earned by it; the server only passes it on.</summary>
        async Task Show(string gesture, float seconds)
        {
            int mine = ++shows;
            await room.Send("gesture", gesture);
            await Task.Delay((int)(seconds * 1000));
            if (mine == shows && this != null && room != null) await room.Send("gesture", "");
        }

        /// <summary>Buy one item; the server takes the money and refuses anyone who is not inside the market.</summary>
        public Task<bool> Buy(string sku) => Act("/api/life/action", "{\"requestId\":\"" + Guid.NewGuid() + "\",\"kind\":\"buy\",\"sku\":\"" + sku + "\"}");

        public Task<bool> Deposit(long minor) => Bank("deposit", minor);
        public Task<bool> Withdraw(long minor) => Bank("withdraw", minor);
        Task<bool> Bank(string kind, long minor) => Act("/api/life/action", "{\"requestId\":\"" + Guid.NewGuid() + "\",\"kind\":\"" + kind + "\",\"amountMinor\":" + minor + "}");

        static string Work(string kind, string more = "") => "{\"requestId\":\"" + Guid.NewGuid() + "\",\"kind\":\"" + kind + "\"" + more + "}";
        public Task<bool> StartShelving() => Act("/api/life/action", Work("start_work", ",\"task\":\"shelf_stock\""));
        public Task<bool> PlaceStock(string shiftId, string sku, string shelf) => Act("/api/life/action", Work("place_stock", ",\"shiftId\":\"" + shiftId + "\",\"sku\":\"" + sku + "\",\"shelf\":\"" + shelf + "\""));
        public Task<bool> FinishWork(string shiftId) => Act("/api/life/action", Work("finish_work", ",\"shiftId\":\"" + shiftId + "\""));

        // The other trades. The server decides place, order, timing and pay; these only send the request.
        public Task<bool> StartPriceCheck() => Act("/api/life/action", Work("start_work", ",\"task\":\"price_check\""));
        public Task<bool> CheckPrice(string shiftId, string sku, long priceMinor) => Act("/api/life/action", Work("check_price", ",\"shiftId\":\"" + shiftId + "\",\"sku\":\"" + sku + "\",\"priceMinor\":" + priceMinor));
        public Task<bool> AcceptDelivery() => Act("/api/life/action", Work("accept_delivery"));
        public Task<bool> FinishDelivery(string id, string destination) => Act("/api/life/action", Work("finish_delivery", ",\"deliveryId\":\"" + id + "\",\"destinationId\":\"" + destination + "\""));
        public Task<bool> AcceptHaircut() => Act("/api/life/action", Work("accept_haircut"));
        public Task<bool> ChooseHaircut(string id, string style) => Act("/api/life/action", Work("choose_haircut", ",\"serviceId\":\"" + id + "\",\"choice\":\"" + style + "\""));
        public Task<bool> CutHair(string id, string tool) => Act("/api/life/action", Work("cut_hair", ",\"serviceId\":\"" + id + "\",\"choice\":\"" + tool + "\""));
        public Task<bool> FinishHaircut(string id) => Act("/api/life/action", Work("finish_haircut", ",\"serviceId\":\"" + id + "\""));
        public Task<bool> StartConstruction() => Act("/api/life/action", Work("start_construction"));
        public Task<bool> PickMaterial(string job, string material) => Act("/api/life/action", Work("pick_material", ",\"jobId\":\"" + job + "\",\"material\":\"" + material + "\""));
        public Task<bool> PlaceMaterial(string job, string material) => Act("/api/life/action", Work("place_material", ",\"jobId\":\"" + job + "\",\"material\":\"" + material + "\""));
        public Task<bool> StartOffice(string task) => Act("/api/life/action", Work("start_office", ",\"task\":\"" + task + "\""));
        public Task<bool> ProcessDocument(string shift, string document, string folder) => Act("/api/life/action", Work("process_document", ",\"shiftId\":\"" + shift + "\",\"document\":\"" + document + "\",\"folder\":\"" + folder + "\""));
        public Task<bool> FinishOffice(string shift) => Act("/api/life/action", Work("finish_office", ",\"shiftId\":\"" + shift + "\""));

        // Real estate: develop (levels 1-3, the owner pays), open the project for level 4 or 5, or pay into an open project.
        public Task<bool> Develop(string property) => Act("/api/property/action", "{\"kind\":\"develop\",\"id\":\"" + property + "\"}");
        public Task<bool> StartUpgrade(string property) => Act("/api/property/action", "{\"kind\":\"start_upgrade\",\"id\":\"" + property + "\"}");
        public Task<bool> FundUpgrade(string property, long minor) => Act("/api/property/action", "{\"kind\":\"fund_upgrade\",\"id\":\"" + property + "\",\"amountMinor\":" + minor + "}");

        // Permanent professions: the server checks the place, age, documents, hours and needs.
        public Task<bool> Apply(string profession) => Act("/api/work/action", "{\"kind\":\"apply\",\"profession\":\"" + profession + "\"}");
        public Task<bool> WorkCommand(string kind) => Act("/api/work/action", "{\"kind\":\"" + kind + "\"}");

        // Daily co-op task: one unit of work per cooldown; the reward needs at least two players who each did their share.
        public Task<bool> CoopAct(string kind) => Act("/api/coop/action", "{\"kind\":\"" + kind + "\"}");

        // PvP arena: adults only, by choice; the server rolls and paces every strike and never takes anybody's money.
        public Task<bool> ArenaAct(string kind) => Act("/api/arena/action", "{\"kind\":\"" + kind + "\"}");
        public Task<bool> ArenaAccept(string id) => Act("/api/arena/action", "{\"kind\":\"accept\",\"id\":\"" + id + "\"}");

        // A duty of the profession: the server checks the place, the waiting time and every answer.
        public Task<bool> OpenMini(string id) => Act("/api/work/action", "{\"kind\":\"open_mini\",\"id\":\"" + id + "\"}");
        public Task<bool> CancelDuty(string id) => Act("/api/work/action", "{\"kind\":\"cancel_duty\",\"id\":\"" + id + "\"}");
        public Task<bool> DoStep(string id, int step, int[] answer) => Act("/api/work/action", "{\"kind\":\"do_step\",\"id\":\"" + id + "\",\"step\":" + step + (answer == null ? "" : ",\"answer\":[" + string.Join(",", answer) + "]") + "}");

        // Education: the server checks the campus, fees, age, lesson time and the exam answers.
        public Task<bool> Enroll(string course) => Act("/api/education/action", "{\"kind\":\"enroll\",\"course\":\"" + course + "\"}");
        public Task<bool> StartLesson(string course) => Act("/api/education/action", "{\"kind\":\"start_lesson\",\"course\":\"" + course + "\"}");
        public Task<bool> FinishLesson(string id) => Act("/api/education/action", "{\"kind\":\"finish_lesson\",\"id\":\"" + id + "\"}");
        public Task<bool> CancelLesson(string id) => Act("/api/education/action", "{\"kind\":\"cancel_lesson\",\"id\":\"" + id + "\"}");
        public Task<bool> StartExam(string course) => Act("/api/education/action", "{\"kind\":\"start_exam\",\"course\":\"" + course + "\"}");
        public Task<bool> SubmitExam(string id, int[] answers) => Act("/api/education/action", "{\"kind\":\"submit_exam\",\"id\":\"" + id + "\",\"answers\":[" + string.Join(",", answers) + "]}");

        public Task<bool> ClaimGoal(string goal) => Act("/api/goals/claim", "{\"goal\":\"" + goal + "\"}");

        async Task<bool> Act(string path, string body)
        {
            if (Acting) return false;   // one action at a time: a double click does nothing
            Acting = true; ActionError = null;
            try
            {
                var response = await http.PostAsync(api + path, new StringContent(body, System.Text.Encoding.UTF8, "application/json"));
                if (!response.IsSuccessStatusCode) ActionError = LocalLogin.Between(await response.Content.ReadAsStringAsync(), "code") ?? response.StatusCode.ToString();
                return response.IsSuccessStatusCode;
            }
            catch (Exception e) { ActionError = e.Message; return false; }
            finally { Acting = false; dirty = true; }
        }
    }
}
