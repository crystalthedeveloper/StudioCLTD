import { Euler, MathUtils, Object3D, Quaternion, Vector3 } from "three";

const { clamp, degToRad } = MathUtils;
const maxYaw = degToRad(68);
const maxPitch = degToRad(32);

// On this Mixamo rig the face points along local +Z and the neck rests
// aligned with Spine2. Aim from the eyes in the moving torso's frame.
export function createVillainGaze(actor: Object3D) {
  const neck = actor.getObjectByName("mixamorigNeck")!;
  const head = actor.getObjectByName("mixamorigHead")!;
  const leftEye = actor.getObjectByName("mixamorigLeftEye")!;
  const rightEye = actor.getObjectByName("mixamorigRightEye")!;
  const eyes = new Vector3(),
    direction = new Vector3();
  const inverseTorso = new Quaternion();
  const angles = new Euler(0, 0, 0, "YXZ");
  const viewer = new Quaternion(),
    display = new Quaternion(),
    goal = new Quaternion();
  const joints = [
    { bone: neck, weight: 0.35, rotation: new Quaternion() },
    { bone: head, weight: 0.65, rotation: new Quaternion() },
  ];
  let initialized = false;

  function aimAt(point: Vector3, result: Quaternion) {
    direction.copy(point).sub(eyes).applyQuaternion(inverseTorso);
    const yaw = Math.atan2(direction.x, direction.z);
    const pitch = -Math.atan2(
      direction.y,
      Math.hypot(direction.x, direction.z),
    );
    return result.setFromEuler(
      angles.set(
        clamp(pitch, -maxPitch, maxPitch),
        clamp(yaw, -maxYaw, maxYaw),
        0,
        "YXZ",
      ),
    );
  }

  return function update(
    dt: number,
    camera: Vector3,
    panel: Vector3,
    glance: number,
    emphasis: number,
  ) {
    leftEye
      .getWorldPosition(eyes)
      .lerp(rightEye.getWorldPosition(direction), 0.5);
    neck.parent!.getWorldQuaternion(inverseTorso).invert();
    aimAt(camera, viewer);
    if (glance > 0) viewer.slerp(aimAt(panel, display), glance);

    const smoothing = 1 - Math.exp(-15 * dt);
    for (const { bone, weight, rotation } of joints) {
      if (!initialized) rotation.copy(bone.quaternion);
      // Keep a little of the performed head tilt around the gaze axis.
      const roll = clamp(
        angles.setFromQuaternion(bone.quaternion, "YXZ").z,
        -0.25,
        0.25,
      );
      goal.identity().slerp(viewer, weight);
      goal.multiply(display.setFromEuler(angles.set(0, 0, roll * 0.6, "YXZ")));
      rotation.slerp(goal, smoothing);
      bone.quaternion.copy(rotation);
    }
    initialized = true;
    // Add the voice emphasis after aiming so the look-at does not cancel a nod.
    head.rotateX(0.075 * emphasis);
    head.rotateZ(-0.027 * emphasis);
  };
}
