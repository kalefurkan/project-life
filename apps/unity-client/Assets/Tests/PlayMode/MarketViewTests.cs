using System.Collections;
using System.IO;
using NUnit.Framework;
using ProjectLife.Net;
using UnityEngine;
using UnityEngine.TestTools;

public class MarketViewTests
{
    [UnityTest]
    public IEnumerator MarketFacesStreet()
    {
        var go = new GameObject("Market review");
        var world = go.AddComponent<WorldImporter>();
        var sun = go.AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.intensity = 1.2f;
        sun.transform.rotation = Quaternion.Euler(50, -30, 0);
        var cam = new GameObject("Review camera").AddComponent<Camera>();
        try
        {
            world.LoadHood("district");
            world.LoadAround(-11, -11, 2);
            yield return null;
            var market = GameObject.Find("district:building:market");
            var levels = market.GetComponent<LODGroup>().GetLODs();
            Assert.AreEqual(3, levels.Length);
            var center = Coordinates.ToUnity(-11,-11);
            Assert.AreEqual(center, market.transform.position);
            var output = System.Environment.GetEnvironmentVariable("PL_MARKET_SHOTS");
            if (!string.IsNullOrEmpty(output))
            {
                Directory.CreateDirectory(output);

                foreach (var near in new[]{true,false})
                {
                    cam.fieldOfView = near ? 62 : 40;
                    cam.transform.position = center + (near ? new Vector3(-3,4.5f,8.4f) : new Vector3(-17,24,15));
                    cam.transform.LookAt(center + Vector3.up * 1.7f);
                    yield return null;
                    Capture(cam, Path.Combine(output, near ? "near.png" : "far.png"));
                }
            }
            foreach (var level in levels)
            {
                var bounds = level.renderers[0].bounds;
                Debug.Log("Market bounds " + bounds);
                Assert.That(bounds.min.y, Is.EqualTo(0).Within(.01));
                Assert.That(bounds.size.x, Is.EqualTo(9).Within(.2));
                Assert.That(bounds.max.z - center.z, Is.EqualTo(4.35).Within(.05), "Awning must face the entrance");
            }
        }
        finally { Object.Destroy(cam.gameObject); Object.Destroy(go); }
    }

    static void Capture(Camera cam, string path)
    {
        var target = RenderTexture.GetTemporary(1600, 900, 24);
        var previous = RenderTexture.active;
        var image = new Texture2D(1600, 900, TextureFormat.RGB24, false);
        try
        {
            cam.targetTexture = target;
            cam.Render();
            RenderTexture.active = target;
            image.ReadPixels(new Rect(0,0,1600,900),0,0);
            File.WriteAllBytes(path, image.EncodeToPNG());
        }
        finally
        {
            cam.targetTexture = null;
            RenderTexture.active = previous;
            RenderTexture.ReleaseTemporary(target);
            Object.Destroy(image);
        }
    }
}
