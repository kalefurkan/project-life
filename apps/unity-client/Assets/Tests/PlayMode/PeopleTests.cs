using System;
using System.Collections;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;

namespace ProjectLife.Net.Tests
{
    public class PeopleTests
    {
        static readonly string[] uniforms = { "apron", "army", "casual", "chef", "cleaner", "courier", "driver", "farm", "fire", "garden", "guard", "helmet", "hotel", "medical", "overall", "pilot", "police", "robe", "sea", "suit" };
        static string Look(bool man, string skin = "Buğday", string hair = "Kahve") => "{\"faceModel\":\"" + (man ? "Erkek" : "Kadın") + "\",\"skin\":\"" + skin + "\",\"hairColor\":\"" + hair + "\"}";
        GameObject root; Camera cam;

        [SetUp] public void Stage()
        {
            root = new GameObject("Stage");
            var light = new GameObject("Sun").AddComponent<Light>(); light.type = LightType.Directional; light.intensity = 1.2f; light.shadows = LightShadows.Soft; light.transform.SetParent(root.transform); light.transform.rotation = Quaternion.Euler(45, 200, 0);
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane); floor.transform.SetParent(root.transform); floor.transform.localScale = Vector3.one * 5; floor.GetComponent<Renderer>().material.color = new Color(.8f, .8f, .74f);
            cam = new GameObject("Cam").AddComponent<Camera>(); cam.transform.SetParent(root.transform); cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = new Color(.75f, .84f, .88f); cam.fieldOfView = 30;
        }
        [TearDown] public void Clear() => UnityEngine.Object.Destroy(root);

        static Bounds Box(Person p)
        {
            var mesh = new Mesh(); var r = p.GetComponentInChildren<SkinnedMeshRenderer>(); r.BakeMesh(mesh, true);
            var points = mesh.vertices.Select(v => r.transform.TransformPoint(v)).ToArray(); var b = new Bounds(points[0], Vector3.zero);
            foreach (var v in points) b.Encapsulate(v);
            UnityEngine.Object.Destroy(mesh); return b;
        }

        [UnityTest] public IEnumerator EveryUniformFitsBothBodies()
        {
            var people = new System.Collections.Generic.List<Person>();
            for (int i = 0; i < uniforms.Length; i++) foreach (var man in new[] { false, true })
            {
                var p = Person.Create(root.transform, Look(man), "uniform:" + uniforms[i]);
                Assert.AreEqual("job_" + uniforms[i] + (man ? "_m" : "_f"), p.Model);
                p.transform.position = new Vector3(i % 10 - 4.5f + (man ? .45f : 0), 0, i / 10 * -2.2f); p.Face(Quaternion.Euler(0, 180, 0)); people.Add(p);
            }
            yield return new WaitForSeconds(.4f);
            foreach (var p in people) { var b = Box(p); Assert.That(b.size.y, Is.InRange(1.5f, 2.1f), p.Model); Assert.That(b.min.y, Is.InRange(-.08f, .08f), p.Model + " stands on the ground"); }
            cam.transform.position = new Vector3(0, 4.2f, -17); cam.transform.LookAt(new Vector3(0, .6f, -1)); WorldArtTests.Save(cam, "people-uniforms");
        }

        [UnityTest] public IEnumerator EightMotionsPlay()
        {
            var wanted = new (string key, string clip)[] { ("idle", "Idle_Neutral"), ("walk", "U_Walk_Loop"), ("run", "U_Jog_Fwd_Loop"), ("sit", "U_Sitting_Idle_Loop"), ("hammer", "U_Fixing_Kneeling"), ("wave", "Wave"), ("eat", "PL_eat"), ("drink", "PL_drink") };
            var people = wanted.SelectMany((w, i) => new[] { false, true }.Select(man => (w, p: Person.Create(root.transform, Look(man, man ? "Koyu" : "Açık", man ? "Siyah" : "Bakır"), man ? "indigo" : "rose"), x: i * 1.3f - 4.6f, z: man ? -1.5f : 0))).ToArray();
            foreach (var (w, p, x, z) in people) { p.transform.position = new Vector3(x, 0, z); p.Face(Quaternion.Euler(0, 150, 0)); if (w.key is "sit") p.activity = w.key; else if (w.key is not ("idle" or "walk" or "run")) p.gesture = w.key; }
            for (float t = 0; t < 1.3f; t += Time.deltaTime)
            {
                foreach (var (w, p, _, _) in people) if (w.key is "walk" or "run") p.Move(Quaternion.Euler(0, 150, 0) * Vector3.forward * (w.key == "walk" ? 3f : 8f) * Time.deltaTime, Time.deltaTime);
                yield return null;
            }
            foreach (var (w, p, _, _) in people) { Assert.AreEqual(w.clip, p.Playing, p.Model); Assert.AreEqual(w.key is "eat" or "drink", p.Holding); }
            cam.transform.position = new Vector3(0, 2.2f, -15); cam.transform.LookAt(new Vector3(0, .8f, -.7f)); WorldArtTests.Save(cam, "people-motions");
            cam.transform.position = new Vector3(3.9f, 1.5f, -6); cam.transform.LookAt(new Vector3(3.9f, 1.15f, -1)); WorldArtTests.Save(cam, "people-props");
        }

        static string Styled(bool man, string extra) => "{\"faceModel\":\"" + (man ? "Erkek" : "Kadın") + "\",\"skin\":\"Buğday\",\"hairColor\":\"Kahve\"," + extra + "}";

        static bool HasColour(Person p, int rgb) => p.GetComponentsInChildren<Renderer>().Any(r => r.sharedMaterials.Any(m => m != null && ColorUtility.ToHtmlStringRGB(m.color) == rgb.ToString("X6")));

        /// <summary>Eye colour recolours the eyes of both bodies; face shape stretches the head and stays while the body animates.</summary>
        [UnityTest] public IEnumerator EyesAndFaceShapeShow()
        {
            foreach (var man in new[] { true, false })
                foreach (var (name, rgb) in new[] { ("Yeşil", 0x4f8a5a), ("Mavi", 0x4a78b8), ("Gri", 0x7a8794) })
                {
                    var p = Person.Create(root.transform, Styled(man, "\"eyes\":\"" + name + "\""), "amber");
                    Assert.IsTrue(HasColour(p, rgb), (man ? "man " : "woman ") + name + " eyes");
                    UnityEngine.Object.Destroy(p.gameObject);
                }
            var plain = Person.Create(root.transform, Styled(true, "\"face\":\"Oval\""), "amber");
            var round = Person.Create(root.transform, Styled(true, "\"face\":\"Yuvarlak\""), "amber");
            var square = Person.Create(root.transform, Styled(false, "\"face\":\"Köşeli\""), "amber");
            round.Move(new Vector3(0, 0, .1f), .05f); yield return null; yield return null; yield return null;
            Assert.Less(Vector3.Distance(plain.HeadScale, Vector3.one), .03f, "oval stays as modelled: " + plain.HeadScale.ToString("F3"));
            Assert.Greater(round.HeadScale.x, 1.05f, "round is wider"); Assert.Less(round.HeadScale.y, 1f, "and lower");
            Assert.Greater(square.HeadScale.y, 1.03f, "square is tall");
            var shots = System.Environment.GetEnvironmentVariable("PL_SHOTS");
            if (!string.IsNullOrEmpty(shots))
            {
                var cam = new GameObject("cam").AddComponent<Camera>(); cam.fieldOfView = 9; cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = WorldArt.Hex("cfe0d0");
                var sun = new GameObject("sun").AddComponent<Light>(); sun.type = LightType.Directional; sun.transform.rotation = Quaternion.Euler(30, 200, 0);
                foreach (var man in new[] { true, false })
                {
                    var all = new System.Collections.Generic.List<Person>(); int i = 0;
                    foreach (var eyes in new[] { "Kahverengi", "Yeşil", "Mavi", "Ela", "Gri" })
                    {
                        var q = Person.Create(root.transform, Styled(man, "\"eyes\":\"" + eyes + "\",\"face\":\"" + (i % 3 == 0 ? "Oval" : i % 3 == 1 ? "Yuvarlak" : "Köşeli") + "\""), "amber");
                        q.transform.position = new Vector3(i * .62f - 1.24f, 0, 0); all.Add(q); i++;
                    }
                    cam.transform.position = new Vector3(0, 1.62f, 11); cam.transform.LookAt(new Vector3(0, 1.62f, 0)); yield return null; yield return null;
                    WorldArtTests.Save(cam, man ? "faces-m" : "faces-f");
                    foreach (var q in all) UnityEngine.Object.Destroy(q.gameObject);
                    yield return null;
                }
                UnityEngine.Object.Destroy(cam.gameObject); UnityEngine.Object.Destroy(sun.gameObject);
            }
            UnityEngine.Object.Destroy(plain.gameObject); UnityEngine.Object.Destroy(round.gameObject); UnityEngine.Object.Destroy(square.gameObject);
        }

        /// <summary>Hair style, beard, glasses, hat, bag, accessory, height and build of the chosen look show on the body and move with it.</summary>
        [UnityTest] public IEnumerator ChosenLookShowsOnTheBody()
        {
            var cases = new[] {
                ("\"hair\":\"Topuz\"", "hair_bun"), ("\"hair\":\"At kuyruğu\"", "hair_tail"), ("\"hair\":\"Kâkül\"", "hair_fringe"), ("\"hair\":\"Kıvırcık\"", "hair_curls"), ("\"hair\":\"Uzun\"", "hair_long"), ("\"hair\":\"Dalgalı\"", "hair_wavy"),
                ("\"glasses\":\"İnce\"", "glasses_ince"), ("\"glasses\":\"Güneş\"", "glasses_gunes"), ("\"hat\":\"Bere\"", "hat_bere"), ("\"hat\":\"Kasket\"", "hat_kasket"), ("\"hat\":\"Hasır şapka\"", "hat_hasir"), ("\"hat\":\"Fötr\"", "hat_fotr"),
                ("\"bag\":\"Sırt çantası\"", "bag_sirt"), ("\"bag\":\"Omuz çantası\"", "bag_omuz"), ("\"accessory\":\"Atkı\"", "acc_atki"), ("\"accessory\":\"Kulaklık\"", "acc_kulaklik"), ("\"accessory\":\"Kolye\"", "acc_kolye"), ("\"accessory\":\"Papyon\"", "acc_papyon"),
                ("\"beard\":\"Kirli sakal\"", "beard_kirli"), ("\"beard\":\"Sakal\"", "beard_sakal"), ("\"beard\":\"Bıyık\"", "beard_biyik") };
            var shown = new System.Collections.Generic.List<Person>();
            for (int i = 0; i < cases.Length; i++)
            {
                bool man = cases[i].Item2.StartsWith("beard") || i % 2 == 0;
                var p = Person.Create(root.transform, Styled(man, cases[i].Item1), "amber"); p.transform.position = new Vector3(i % 7 * 1.1f - 3.3f, 0, i / 7 * -1.4f); shown.Add(p);
                CollectionAssert.Contains(p.Worn.Select(w => w.name).ToList(), cases[i].Item2, cases[i].Item1);
            }
            var bare = Person.Create(root.transform, Styled(true, "\"hair\":\"Kısa\",\"beard\":\"Yok\""), "amber"); Assert.AreEqual(0, bare.Worn.Count);
            var women = Person.Create(root.transform, Styled(false, "\"beard\":\"Sakal\""), "amber"); Assert.AreEqual(0, women.Worn.Count, "the beard is for men");
            var hatted = Person.Create(root.transform, Styled(true, "\"hat\":\"Bere\",\"hair\":\"Topuz\""), "amber"); CollectionAssert.AreEqual(new[] { "hat_bere" }, hatted.Worn.Select(w => w.name).ToArray());
            var job = Person.Create(root.transform, Styled(true, "\"hat\":\"Bere\""), "uniform:fire"); Assert.AreEqual(0, job.Worn.Count, "a uniform keeps the hat of the job");
            var tall = Person.Create(root.transform, Styled(true, "\"height\":\"Uzun\",\"build\":\"Geniş\""), "amber"); var small = Person.Create(root.transform, Styled(true, "\"height\":\"Kısa\",\"build\":\"İnce\""), "amber");
            yield return null; yield return null;
            Assert.Greater(Box(tall).size.y, Box(bare).size.y * 1.04f); Assert.Less(Box(small).size.y, Box(bare).size.y * .96f); Assert.Greater(Box(tall).size.x, Box(small).size.x);
            // The pieces sit on the head: a hat is above the eyes and inside the width of the shoulders, and moves when the body moves.
            var hat = shown[8]; var worn = hat.Worn[0]; var at = worn.transform.position; var head = Box(hat);
            Assert.Greater(worn.GetComponent<MeshRenderer>().bounds.center.y, head.min.y + head.size.y * .85f, "a hat sits on the top of the head");
            hat.transform.position += Vector3.right * 2; yield return null; Assert.AreEqual(at.x + 2, worn.transform.position.x, .05f);
            hat.transform.position -= Vector3.right * 2;
            yield return new WaitForSeconds(.4f);
            foreach (var (name, x, y, z, h) in new[] { ("looks-heads", 0f, 1.5f, -1f, 1.1f), ("looks-all", 0f, 1.1f, -4f, 1.6f) })
            {
                cam.transform.position = new Vector3(x, y + .3f, -z + 5.5f); cam.transform.LookAt(new Vector3(x, y - .2f, -.7f)); cam.fieldOfView = name == "looks-heads" ? 22 : 42;
                WorldArtTests.Save(cam, name);
            }
        }

        [UnityTest] public IEnumerator DriversSitOnOpenVehicles()
        {
            var models = new[] { "bicycle", "scooter", "cabrio" };
            for (int i = 0; i < 3; i++)
            {
                var car = WorldArt.Create("vh_" + models[i], root.transform); car.transform.position = new Vector3(i * 3 - 3, 0, 0); car.transform.rotation = Quaternion.Euler(0, 110, 0);
                var p = Person.Create(car.transform, Look(i % 2 == 1), "amber"); p.transform.localPosition = CityView.Seat(models[i]); p.riding = true;
            }
            yield return new WaitForSeconds(.5f);
            cam.transform.position = new Vector3(0, 2f, -9); cam.transform.LookAt(new Vector3(0, .8f, 0)); WorldArtTests.Save(cam, "people-drivers");
        }

        [UnityTest] public IEnumerator StreetPeopleWalkTheirErrands()
        {
            var world = root.AddComponent<WorldImporter>(); world.LoadHood("district"); world.LoadAround(0, 0, 2);
            var street = root.AddComponent<StreetPeople>(); street.world = world; yield return null; yield return null;
            Assert.Greater(street.Count, 5);
            var from = Enumerable.Range(0, street.Count).Select(i => street.At(i).transform.position).ToArray();
            yield return new WaitForSeconds(3);
            Assert.Greater(Enumerable.Range(0, street.Count).Count(i => (street.At(i).transform.position - from[i]).magnitude > 2), street.Count / 2);
            var who = Enumerable.Range(0, street.Count).Select(street.At).First(p => p.gameObject.activeSelf && p.Playing == "U_Walk_Loop");
            cam.transform.position = who.transform.position + new Vector3(0, 5, -9); cam.transform.LookAt(who.transform.position + Vector3.up); WorldArtTests.Save(cam, "people-street");
            world.LoadRoom("market"); yield return null; yield return null; Assert.AreEqual(0, street.Count);
        }
    }
}
