using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;

namespace ProjectLife.Net.Tests
{
    public class AtmosphereTests
    {
        [UnityTest]
        public IEnumerator DaySunsetAndNight()
        {
            var go = new GameObject("W"); var world = go.AddComponent<WorldImporter>(); var traffic = go.AddComponent<TrafficView>(); traffic.world = world;
            var cam = new GameObject("Cam").AddComponent<Camera>(); var light = go.AddComponent<DayLight>(); light.world = world; light.cam = cam;
            var focus = new GameObject("Focus").transform; light.focus = focus;
            Assert.AreEqual(9f, light.Hour, .1f, "a visit starts in the morning");
            world.LoadHood("district"); world.LoadAround(4, -10, 2); focus.position = Coordinates.ToUnity(4, -10);
            cam.transform.position = Coordinates.ToUnity(4, -10) + new Vector3(0, 15, -17); cam.transform.LookAt(Coordinates.ToUnity(4, -10));
            float sunny = 0, dark = 0;
            foreach (var (name, hour) in new[] { ("morning", 6.8f), ("day", 13f), ("dusk", 19.1f), ("night", 23f) })
            {
                light.hourOverride = hour; yield return new WaitForSeconds(.5f);
                WorldArtTests.Save(cam, "light-" + name);
                if (name == "day") { sunny = light.Sun.intensity; Assert.AreEqual(0, light.LampsLit); Assert.AreEqual(0, light.Night, .01f); Assert.Less(WorldArt.LampGlass.GetColor("_EmissionColor").maxColorComponent, .01f); }
                if (name == "night") { dark = light.Sun.intensity; Assert.Greater(light.LampsLit, 2); Assert.AreEqual(1, light.Night, .01f); Assert.Greater(WorldArt.LampGlass.GetColor("_EmissionColor").maxColorComponent, 1f); }
            }
            Assert.Less(dark, sunny * .3f);
            world.LoadRoom("market"); yield return new WaitForSeconds(.5f);
            Assert.AreEqual(0, light.Night); Assert.AreEqual(0, light.LampsLit, "a room is lit at night");
            cam.transform.position = new Vector3(0, 9, 9.5f); cam.transform.LookAt(new Vector3(0, 0, .4f)); WorldArtTests.Save(cam, "light-room");
            Object.Destroy(go); Object.Destroy(cam.gameObject); Object.Destroy(focus.gameObject); yield return null;
        }

        [UnityTest]
        public IEnumerator CafeIsLoudestAtItsDoorAndTheSawStaysInTheWorkshop()
        {
            var go = new GameObject("W"); var world = go.AddComponent<WorldImporter>(); 
            var me = new GameObject("me");
            var person = Person.Create(me.transform, "qt_student_f");
            var sound = go.AddComponent<CitySound>(); sound.world = world; sound.bodies = new System.Collections.Generic.Dictionary<string, GameObject> { ["me"] = me }; sound.selfId = "me";
            world.LoadHood("district"); world.LoadAround(-4, -22, 2);
            me.transform.position = Coordinates.ToUnity(-4, -24.6, 1); yield return new WaitForSeconds(2f); float door = sound.CafeLevel;
            me.transform.position = Coordinates.ToUnity(-4, -17, 1); yield return new WaitForSeconds(2f); float street = sound.CafeLevel;
            me.transform.position = Coordinates.ToUnity(-4, -8, 1); yield return new WaitForSeconds(2.5f); float away = sound.CafeLevel;
            world.LoadRoom("w_cafe"); me.transform.position = Vector3.up; yield return new WaitForSeconds(2f); float inside = sound.CafeLevel;
            Debug.Log($"PL_SOUND inside={inside:F3} door={door:F3} street={street:F3} away={away:F3}");
            Assert.Greater(inside, door); Assert.Greater(door, street * 1.5f); Assert.Greater(street, 0); Assert.AreEqual(0, away, .001f);
            world.LoadRoom("w_workshop"); yield return new WaitForSeconds(1f); Assert.AreEqual(0, sound.SawLevel, .001f, "nobody works yet");
            person.gesture = "hammer"; yield return new WaitForSeconds(1.5f); Assert.Greater(sound.SawLevel, .3f);
            world.LoadHood("district"); yield return new WaitForSeconds(2.5f); Assert.AreEqual(0, sound.SawLevel, .001f);
            Object.Destroy(go); Object.Destroy(me); yield return null;
        }
    }
}
