using ProjectLife.Net;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class CreateCityScene
{
    [MenuItem("Project Life/Create Playable City Scene")]
    public static void Create()
    {
        var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
        new GameObject("Bootstrap").AddComponent<PlayableBootstrap>();
        var sun = GameObject.Find("Directional Light"); if (sun != null) Object.DestroyImmediate(sun);   // the bootstrap adds its own
        EditorSceneManager.SaveScene(scene, "Assets/Scenes/PlayableCity.unity");
        Debug.Log("PL_SCENE saved");
    }
}
