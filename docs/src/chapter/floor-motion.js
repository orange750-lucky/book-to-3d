import * as T from '../../vendor/three/three.module.js';

const ease = T.MathUtils.smoothstep;

// Drive the original skeleton directly so the imported skin, hand grips and
// eye height all follow the same squat or fall, even on slower frames.
export function floorPose(kind, t) {
  const slipping = kind === 'slip';
  let depth, thigh, shin, hip, lean;
  if (slipping) {
    // The heels slide forward. At impact the trouser mesh extends 12 cm below the hip
    // pivot, and the heels are 95 cm in front of it on the floor.
    const slide = ease(t, 0, .32);
    const tuck = ease(t, .53, .78);
    const rise = ease(t, .76, 1);
    const angle = 1.5565 * slide;
    const length = .96 - .006 * slide;
    const heel = T.MathUtils.lerp(length * Math.sin(angle), .28, tuck) * (1-rise);
    hip = T.MathUtils.lerp(.10 + length * Math.cos(angle), .42, tuck);
    hip = T.MathUtils.lerp(hip, 1.06, rise);
    // Two-link leg solve keeps heels on the floor as knees fold to stand.
    const height = hip - .10;
    const distance = Math.hypot(heel, height);
    const cosine = (.49**2 + distance**2 - .47**2) / (.98 * distance);
    thigh = Math.atan2(heel, height) + Math.acos(T.MathUtils.clamp(cosine,-1,1));
    shin = Math.atan2(heel-.49*Math.sin(thigh), height-.49*Math.cos(thigh));
    depth = slide*(1-rise);
    lean = (.43*slide + .12*Math.sin(Math.PI*ease(t,.29,.43)) - .99*tuck)*(1-rise);
  } else {
    depth = ease(t, 0, .43) * (1 - ease(t, .61, 1));
    thigh = 1.29 * depth;
    shin = -1.24 * depth;
    hip = .10 + .49 * Math.cos(thigh) + .47 * Math.cos(shin);
    lean = -.75 * depth;
  }
  return {thigh, shin, hip, lean, depth, slipping,
    eyeDrop:1.06-hip + .88*(1-Math.cos(lean)), roll:slipping ? -.13*depth : 0};
}

export function applyFloorPose(actor, pose) {
  const joints=actor.userData.rig.joints;
  joints.pelvis.position.y=pose.hip;
  joints.spine.rotation.x=pose.lean;
  joints.head.rotation.x=-pose.lean*.32;
  for (const side of ['left','right']) {
    joints[side+'-leg'].rotation.x=pose.thigh;
    joints[side+'-knee'].rotation.x=pose.shin-pose.thigh;
    joints[side+'-ankle'].rotation.x=-pose.shin;
    if (pose.slipping) {
      const sign=side==='left'?-1:1;
      joints[side+'-arm'].rotation.set(-.3*pose.depth,0,sign*.85*pose.depth);
      joints[side+'-elbow'].rotation.x=.43*pose.depth;
    }
  }
  actor.updateWorldMatrix(true,true);
}
