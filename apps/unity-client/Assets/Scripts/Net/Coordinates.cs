using UnityEngine;

namespace ProjectLife.Net
{
    /// <summary>
    /// The one place where server/web coordinates become Unity coordinates (V2.1: documented and tested).
    /// Server and the Three.js client: right-handed, Y up, ground plane = (x, z), a character with heading θ faces (sin θ, cos θ).
    /// Unity: left-handed, Y up. glTF importers (glTFast) mirror the X axis, so the world is mirrored the same way:
    /// unity.x = -server.x, unity.z = server.z, yaw_unity = -θ. Models and the world then stay consistent with each other.
    /// </summary>
    public static class Coordinates
    {
        public static Vector3 ToUnity(double x, double z, float y = 0f) => new Vector3(-(float)x, y, (float)z);
        public static (double x, double z) ToServer(Vector3 p) => (-p.x, p.z);
        public static float YawToUnity(float serverRadians) => -serverRadians * Mathf.Rad2Deg;
        public static float YawToServer(float unityDegrees) => -unityDegrees * Mathf.Deg2Rad;
    }
}
