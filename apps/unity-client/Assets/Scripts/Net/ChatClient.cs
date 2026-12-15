using System.Collections.Generic;
using System.Threading.Tasks;
using Colyseus;
using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>City chat: ready phrases or free text; the server decides who may write and who hears (age, channel, blocks, muting).</summary>
    public class ChatClient : MonoBehaviour
    {
        public Room<CityState> room;
        public readonly List<ChatEvent> Log = new();
        public string LastError { get; private set; }
        bool subscribed;

        void Update()
        {
            if (subscribed || room == null) return;
            subscribed = true;
            room.OnMessage<ChatEvent>("chat", e => { Log.Add(e); if (Log.Count > 50) Log.RemoveAt(0); });
            room.OnMessage<string>("chat_error", e => LastError = e);
        }

        public Task SendText(string channel, string text) { LastError = null; return room.Send("chat", new ChatSend { channel = channel, text = text }.ToMap()); }
        public Task SendPhrase(string channel, int phrase) { LastError = null; return room.Send("chat", new ChatSend { channel = channel, phrase = phrase }.ToMap()); }
    }
}
