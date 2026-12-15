using UnityEngine;

namespace ProjectLife.Net
{
    public class FollowCamera : MonoBehaviour
    {
        public Transform target;
        public Vector3 offset = new Vector3(0, 7, -7);
        void LateUpdate()
        {
            if (target == null) return;
            transform.position = Vector3.Lerp(transform.position, target.position + offset, 1f - Mathf.Exp(-6f * Time.deltaTime));
            transform.LookAt(target.position + Vector3.up * 0.5f);
        }
    }
}
