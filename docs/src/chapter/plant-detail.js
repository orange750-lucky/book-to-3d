import * as T from '../../vendor/three/three.module.js';
import {mergeGeometries} from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

function foliage(count, phase) {
  const positions = [], indices = [], colors = [], stalks = [], veins = [];
  const green = new T.Color();
  const crown = new T.Group();
  for (let i = 0; i < count; i++) {
    const angle = phase + i * 2.39996;
    const outward = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new T.Vector3(-outward.z, 0, outward.x);
    const tier = i / (count - 1);
    const spread = .81 - .46 * tier;
    const rise = .23 + .32 * tier;
    const curl = .08 + .06 * Math.sin(i * 2);
    const base = outward.clone().multiplyScalar(.05);
    const joint = outward.clone().multiplyScalar(.18 + .1 * Math.cos(i));
    joint.y = .2 + .33 * tier;
    const stalk = new T.QuadraticBezierCurve3(base, base.clone().lerp(joint, .45)
      .addScaledVector(outward, -.08), joint);
    stalks.push(new T.TubeGeometry(stalk, 7, .011, 6, false));

    // The ribs and lamina share a surface so veins follow both the fold and the twist.
    function surface(t, side) {
      const belly = Math.sin(Math.PI * t) ** .82;
      const width = (.18 + .035 * Math.cos(i * 3)) * belly;
      const p = joint.clone().addScaledVector(outward, spread * t ** 1.35)
        .addScaledVector(across, side * width + curl * t * t);
      p.y += rise * t + (.16 - .05 * tier) * belly
        - width * (.32 * Math.abs(side) + side * .28 * Math.sin(angle + t * 2));
      return p;
    }
    const offset = positions.length / 3;
    for (let row = 0; row <= 12; row++) {
      for (let col = 0; col <= 4; col++) {
        const t = row / 12, side = (col - 2) / 2;
        positions.push(...surface(t, side).toArray());
        green.setHSL(.246 + .018 * Math.cos(i), .35 + .06 * tier,
          .20 + .075 * tier + .043 * t + .022 * side);
        colors.push(green.r, green.g, green.b);
        const k = offset + row * 5 + col;
        if (row < 12 && col < 4) indices.push(k, k + 1, k + 5, k + 1, k + 6, k + 5);
      }
    }
    function rib(from, to, side, radius) {
      const points = Array.from({length: 7}, (_, j) => {
        const p = surface(T.MathUtils.lerp(from, to, j / 6), side * j / 6);
        p.y += radius * .65;
        return p;
      });
      veins.push(new T.TubeGeometry(new T.CatmullRomCurve3(points), 6, radius, 4, false));
    }
    rib(0, .96, 0, .005);
    for (const t of [.22, .45, .65]) {
      for (const side of [-.84, .84]) rib(t, t + .16, side, .0024);
    }
  }
  const blades = new T.BufferGeometry();
  blades.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  blades.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  blades.setIndex(indices);
  blades.computeVertexNormals();
  for (const [name, geometry, finish] of [
    ['Leaf blades', blades, {vertexColors: true, side: T.DoubleSide}],
    ['Leaf stalks', mergeGeometries(stalks), {color: 0x526b36}],
    ['Leaf veins', mergeGeometries(veins), {color: 0x789058}]
  ]) {
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({roughness: .72, ...finish}));
    mesh.name = name;
    crown.add(mesh);
  }
  return crown;
}

export function refinePlants(root) {
  for (const [potName, soilName, leafName, count, phase] of [
    ['Plant pot', 'Plant soil', 'Plant leaf', 14, .4],
    ['Penthouse planter', 'Penthouse soil', 'Penthouse leaf', 11, 1.7]
  ]) {
    const pot = root.getObjectByName(potName), soil = root.getObjectByName(soilName);
    const originals = root.children.filter(o => o.name === leafName ||
      (o.name.startsWith(leafName + '.') && /^\d+$/.test(o.name.slice(leafName.length + 1))));
    if (!pot || !soil || !originals.length) continue;
    // Measure in building coordinates, including the Blender cylinder rotations.
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    const bounds = object => {
      object.geometry.computeBoundingBox();
      return object.geometry.boundingBox.clone().applyMatrix4(
        new T.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
    };
    const potBox = bounds(pot), soilBox = bounds(soil);
    const canopy = new T.Box3();
    originals.forEach(o => canopy.union(bounds(o)));
    const center = soilBox.getCenter(new T.Vector3());
    const crown = foliage(count, phase);
    const natural = new T.Box3().setFromObject(crown);
    // Fit around the root cluster so the stems emerge from the original soil.
    crown.scale.set(Math.min((center.x - canopy.min.x) / -natural.min.x,
      (canopy.max.x - center.x) / natural.max.x),
    (canopy.max.y - soilBox.max.y) / natural.max.y,
    Math.min((center.z - canopy.min.z) / -natural.min.z,
      (canopy.max.z - center.z) / natural.max.z)).multiplyScalar(.98);
    crown.position.set(center.x, soilBox.max.y - .003, center.z);
    const radius = (potBox.max.x - potBox.min.x) / 2;
    const lipHeight = Math.max(.031, soilBox.max.y - potBox.max.y + .012);
    const profile = [[.95,-.021],[.99,-.014],[1,.001],[.99,lipHeight-.005],
      [.97,lipHeight],[.87,lipHeight],[.85,lipHeight-.008],[.85,-.009]];
    const rim = new T.Mesh(new T.LatheGeometry(profile.map(([r,y]) =>
      new T.Vector2(r * radius, y)), 64), pot.material);
    rim.name = potName + ' rolled rim';
    rim.position.set(center.x, potBox.max.y, center.z);
    crown.name = potName + ' foliage';
    crown.userData.collidable = rim.userData.collidable = false;
    originals.forEach(o => o.removeFromParent());
    root.add(crown, rim);
  }
}
