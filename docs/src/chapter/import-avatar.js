import { Float32BufferAttribute, Group, MathUtils, Quaternion, Vector3 } from '../../vendor/three/three.module.js';
import { clone } from '../../vendor/three/examples/jsm/utils/SkeletonUtils.js';

const mouthGeometry = new WeakMap();

function addMouthTarget(mesh) {
  // Coordinates are in the supplied Wolf3D mesh's bind space. Only the
  // lower lip, nearby chin skin and lower teeth follow the opening jaw.
  const source = mesh.geometry;
  let geometry = mouthGeometry.get(source);
  if (!geometry) {
    geometry = source.clone();
    geometry.morphTargetsRelative = true;
    const positions = geometry.attributes.position;
    const deltas = new Float32BufferAttribute(new Float32Array(positions.count * 3), 3);
    const teeth = mesh.material.name === 'Wolf3D_Teeth';
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      let weight = 1 - MathUtils.smoothstep(y, 1.656, 1.658);
      if (!teeth) {
        weight *= (1 - MathUtils.smoothstep(Math.abs(x), .012, .040))
          * MathUtils.smoothstep(y, 1.603, 1.644)
          * MathUtils.smoothstep(z, .075, .107);
      }
      deltas.setXYZ(i, 0, -.014 * weight, -.002 * weight);
    }
    deltas.name = 'mouthOpen';
    geometry.morphAttributes.position = [deltas];
    mouthGeometry.set(source, geometry);
  }
  mesh.geometry = geometry;
  mesh.updateMorphTargets();
}

function mouthControls(model) {
  const controls = [];
  model.traverse(mesh => {
    const entry = Object.entries(mesh.morphTargetDictionary ?? {}).find(
      ([name]) => /^(jawOpen|mouthOpen|viseme_aa)$/i.test(name)
    );
    if (entry) controls.push({ mesh, index: entry[1] });
  });
  if (controls.length) return controls;
  model.traverse(mesh => {
    if (mesh.material?.name === 'Wolf3D_Skin' || mesh.material?.name === 'Wolf3D_Teeth') {
      addMouthTarget(mesh);
      controls.push({ mesh, index: mesh.morphTargetDictionary.mouthOpen });
    }
  });
  return controls;
}

// The imported character is Y-up, faces +Z, and has numbered bone names.
export function attachAvatar(actor, source) {
  const model = clone(source.scene ?? source);
  const frame = new Group();
  frame.rotation.y = Math.PI;
  frame.scale.setScalar(1.2);
  frame.userData.collidable = false;
  frame.add(model);
  frame.updateMatrixWorld(true);

  const bones = new Map();
  model.traverse(node => {
    if (node.isBone) bones.set(node.name.replace(/_\d+$/, ''), node);
    if (node.isSkinnedMesh) node.frustumCulled = false;
  });

  const joints = actor.userData.rig.joints;
  const bindings = [];
  const down = new Vector3(0, -1, 0);
  function bind(name, jointName, tip, anchor = joints[jointName], offset = new Vector3()) {
    const bone = bones.get(name);
    const rest = bone.getWorldQuaternion(new Quaternion());
    if (tip) {
      // Rotate the imported A-pose segment into the driver's neutral limb axis.
      const axis = bones.get(tip).getWorldPosition(new Vector3())
        .sub(bone.getWorldPosition(new Vector3())).normalize();
      rest.premultiply(new Quaternion().setFromUnitVectors(axis, down));
    }
    bindings.push({ bone, joint: joints[jointName], rest, anchor, offset });
  }

  bind('Hips', 'pelvis');
  bind('Spine', 'spine');
  bind('Neck', 'neck');
  // The head bone pivots below the mouth. Align the teeth to the existing
  // mouth target used by the cup and spoon interactions.
  const teeth = new Vector3(0, 1.66, .09).applyMatrix4(frame.matrixWorld);
  const headOffset = bones.get('Head').getWorldPosition(new Vector3()).sub(teeth);
  const mouth = actor.getObjectByName('mouth');
  const controls = mouthControls(model);
  bind('Head', 'head', null, mouth, headOffset);

  for (const side of ['Left', 'Right']) {
    const joint = part => side.toLowerCase() + '-' + part;
    bind(side + 'Arm', joint('arm'), side + 'ForeArm');
    bind(side + 'ForeArm', joint('elbow'), side + 'Hand');
    const palm = side + 'HandMiddle1';
    const palmLength = bones.get(palm).getWorldPosition(new Vector3())
      .distanceTo(bones.get(side + 'Hand').getWorldPosition(new Vector3()));
    bind(side + 'Hand', joint('wrist'), palm, joints[joint('grip')], new Vector3(0, palmLength, 0));
    bind(side + 'UpLeg', joint('leg'), side + 'Leg');
    bind(side + 'Leg', joint('knee'), side + 'Foot');
    bind(side + 'Foot', joint('ankle'));
  }

  // Keep every interaction joint and named proxy available to the driver.
  const proxyMaterials = new Map();
  function hiddenMaterial(original) {
    if (!proxyMaterials.has(original)) {
      const material = original.clone();
      material.visible = false;
      proxyMaterials.set(original, material);
    }
    return proxyMaterials.get(original);
  }
  for (const joint of Object.values(joints)) {
    for (const child of joint.children) {
      if (child.isMesh) {
        child.material = Array.isArray(child.material)
          ? child.material.map(hiddenMaterial)
          : hiddenMaterial(child.material);
      }
    }
  }
  actor.add(frame);

  const position = new Vector3();
  const rotation = new Quaternion();
  const parentRotation = new Quaternion();
  function sync() {
    const opening = MathUtils.clamp((mouth.scale.y - 1) / 5, 0, 1);
    for (const { mesh, index } of controls) mesh.morphTargetInfluences[index] = opening;
    // Bindings run parent first, including when the driver has just applied IK.
    for (const { bone, joint, rest, anchor, offset } of bindings) {
      joint.getWorldQuaternion(rotation);
      position.copy(offset).applyMatrix4(joint.matrixWorld);
      if (anchor !== joint) {
        position.sub(joint.getWorldPosition(translation));
        position.add(anchor.getWorldPosition(translation));
      }
      bone.position.copy(bone.parent.worldToLocal(position));
      bone.parent.getWorldQuaternion(parentRotation);
      bone.quaternion.copy(parentRotation.invert()).multiply(rotation).multiply(rest);
    }
  }
  const translation = new Vector3();
  sync();
  return sync;
}
