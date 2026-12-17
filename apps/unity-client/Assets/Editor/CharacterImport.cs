using UnityEditor;
using UnityEngine;

/// <summary>The people use plain clips played from code (legacy Animation): no controller asset to keep in step with the list of clips.</summary>
class CharacterImport : AssetPostprocessor
{
    static readonly string[] once = { "Interact", "PickUp", "Enter", "Exit", "Wave" };

    void OnPreprocessModel()
    {
        if (!assetPath.Contains("Resources/Characters/")) return;
        var model = (ModelImporter)assetImporter;
        bool clips = assetPath.Contains("/clips_");
        model.animationType = ModelImporterAnimationType.Legacy;
        model.importAnimation = clips; model.preserveHierarchy = true;
        model.importBlendShapes = model.importCameras = model.importLights = false;
        model.isReadable = false; model.animationCompression = ModelImporterAnimationCompression.KeyframeReduction;
    }

    void OnPostprocessAnimation(GameObject root, AnimationClip clip)
    {
        if (!assetPath.Contains("Resources/Characters/")) return;
        clip.legacy = true;
        clip.wrapMode = System.Array.Exists(once, o => clip.name.Contains(o)) && !clip.name.Contains("Loop") ? WrapMode.PingPong : WrapMode.Loop;
    }
}
