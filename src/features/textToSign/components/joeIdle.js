import * as THREE from 'three';

// Arm directions in Joe's own space: +y up, +z front. Left side; right side is mirrored.
const POSE = { upper: [0.13, -1, 0.06], fore: [-0.33, -0.72, 0.6], hand: [-0.8, -0.45, 0.4] };

export function createIdle(joe) {
  const find = (n) => {
    const bone = joe.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));
    if (!bone) throw new Error('Joe bone not found: ' + n);
    return bone;
  };

  const aim = (bone, child, [x, y, z]) => {
    joe.updateMatrixWorld(true);
    const from = child.getWorldPosition(new THREE.Vector3())
      .sub(bone.getWorldPosition(new THREE.Vector3())).normalize();
    const to = new THREE.Vector3(x, y, z).normalize()
      .applyQuaternion(joe.getWorldQuaternion(new THREE.Quaternion()));
    const world = new THREE.Quaternion().setFromUnitVectors(from, to)
      .multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  };

  // Call createIdle right after loading, while Joe is still in his rest pose.
  const arms = [];
  for (const [side, m] of [['L', 1], ['R', -1]]) {
    const upper = find(`DEF-upper_arm.${side}`);
    const fore = find(`DEF-forearm.${side}`);
    const hand = find(`DEF-hand.${side}`);
    const finger = find(`DEF-f_middle.01.${side}`);
    const bones = [upper, fore, hand];
    const rest = bones.map((b) => b.quaternion.clone());
    const flip = ([x, y, z]) => [x * m, y, z];
    aim(upper, fore, flip(POSE.upper));
    aim(fore, hand, flip(POSE.fore));
    aim(hand, finger, flip(POSE.hand));
    const idle = bones.map((b) => b.quaternion.clone());
    // Signs start and end with the arms down, so idle blends from there, not from the A-pose.
    bones.forEach((b, i) => b.quaternion.copy(rest[i]));
    aim(upper, fore, flip([0.13, -1, 0.04]));
    aim(fore, hand, flip([0.05, -1, 0.12]));
    const neutral = bones.map((b) => b.quaternion.clone());
    bones.forEach((b, i) => b.quaternion.copy(rest[i]));
    arms.push({ bones, rest: neutral, idle });
  }

  let weight = 0;
  let target = 1;
  let time = 0;
  const breath = new THREE.Quaternion();
  const axis = new THREE.Vector3(1, 0, 0);

  return {
    start() { target = 1; },
    stop() { target = 0; },
    // True while the arms are still moving back to rest.
    busy() { return target === 0 && weight > 0; },
    // Call every frame with the seconds since the last frame.
    update(delta) {
      if (weight === 0 && target === 0) return; // signing: do not touch the bones
      time += delta;
      const step = delta / 0.3;
      weight = target > weight ? Math.min(target, weight + step) : Math.max(target, weight - step);
      breath.setFromAxisAngle(axis, Math.sin(time * 1.6) * 0.008 * weight);
      for (const { bones, rest, idle } of arms) {
        bones.forEach((b, i) => b.quaternion.slerpQuaternions(rest[i], idle[i], weight));
        bones[0].quaternion.multiply(breath);
      }
    },
  };
}
