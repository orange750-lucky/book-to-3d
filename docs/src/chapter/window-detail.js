import * as T from '../../vendor/three/three.module.js';
import {mergeGeometries} from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

const unit = new T.BoxGeometry();
const metal = new T.MeshStandardMaterial({color: 0xa78958, metalness: .58, roughness: .32});
const rubber = new T.MeshStandardMaterial({color: 0x313331, roughness: .86});
const stone = new T.MeshStandardMaterial({color: 0xd0c4af, roughness: .55});

function curtains(width, height, side, drawn = false) {
  const cloth = new T.PlaneGeometry(1, 1, 48, 18);
  const points = cloth.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const u = points.getX(i) + .5, v = points.getY(i) + .5;
    const gather = Math.exp(-((v - .4) ** 2) / .036);
    const phase = u * Math.PI * 10 + .35 * Math.sin(v * 4);
    points.setXYZ(i, side * u * width * (1 - (drawn ? 0 : .46) * gather),
      (v - .5) * height + .018 * (1 - v) ** 4 * Math.cos(phase),
      (.032 + .018 * (1 - v)) * Math.cos(phase) + .025 * gather);
  }
  cloth.computeVertexNormals();
  return cloth;
}

function dressWindow(root, {label, pane, imported, bays, divisions, finish, textile}) {
  if (!pane || root.getObjectByName(label + ' window joinery')) return;
  // Source shells use building coordinates. The imported surround and image
  // overlap: the clear aperture was measured between their visible jamb faces.
  pane.updateWorldMatrix(true, false);
  pane.geometry.computeBoundingBox();
  const toRoot = root.matrixWorld.clone().invert().multiply(pane.matrixWorld);
  const bounds = pane.geometry.boundingBox.clone().applyMatrix4(toRoot);
  const left = imported ? -5.566 : bounds.min.x;
  const right = imported ? 1.787 : bounds.max.x;
  const bottom = imported ? 8.97 : bounds.min.y;
  const top = imported ? 11.48 : bounds.max.y;
  const z = imported ? -3.595 : bounds.max.z;
  const w = right - left, h = top - bottom;
  const group = new T.Group();
  group.name = label + ' window joinery';
  group.position.set((left + right) / 2, (bottom + top) / 2, z);
  group.userData.collidable = false;
  root.add(group);

  const glass = new T.MeshPhysicalMaterial({
    color: 0xbacfd0, roughness: .16, metalness: .06, clearcoat: .86,
    transparent: true, opacity: imported ? .13 : .51, depthWrite: false,
    emissive: 0xaebfc0, emissiveIntensity: imported ? .08 : .28
  });
  if (imported) {
    const sheet = new T.Mesh(new T.PlaneGeometry(w, h), glass);
    sheet.name = 'Suite clear glazing';
    group.add(sheet);
  } else {
    // Flatten the original box to one room-facing surface, retaining its node.
    const b = pane.geometry.boundingBox, s = b.getSize(new T.Vector3());
    const c = b.getCenter(new T.Vector3());
    pane.geometry = new T.PlaneGeometry(s.x, s.y).translate(c.x, c.y, b.max.z);
    pane.material = glass;
  }

  const enamel = new T.MeshStandardMaterial({color: finish, roughness: .44});
  const batches = new Map();
  function bar(material, x, y, depth, width, height, thickness) {
    const part = unit.clone().scale(width, height, thickness).translate(x, y, depth);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(part);
  }
  const xs = divisions ? divisions.map(x => x - group.position.x)
    : Array.from({length: bays - 1}, (_, i) => w * ((i + 1) / bays - .5));
  const edges = [-w / 2, ...xs, w / 2];
  for (const side of [-1, 1]) {
    bar(enamel, side * w / 2, 0, .055, .068, h, .14);
    bar(enamel, 0, side * h / 2, .055, w + .068, .074, .14);
  }
  // Each light has rebated beads and an upper transom. The ballroom's
  // original mullions remain the structural posts between adjacent sashes.
  const rail = h * .22;
  for (let i = 1; i < edges.length; i++) {
    const a = edges[i - 1], b = edges[i], mid = (a + b) / 2;
    if (i > 1 && !divisions) bar(enamel, a, 0, .063, .054, h, .1);
    for (const x of [a + .034, b - .034]) {
      bar(rubber, x, 0, .014, .026, h - .055, .025);
      bar(enamel, x, -.01, .053, .029, h - .074, .056);
    }
    bar(enamel, mid, rail, .058, b - a - .055, .051, .08);
    for (const y of [-h / 2 + .047, rail - .032, h / 2 - .047])
      bar(rubber, mid, y, .021, b - a - .08, .019, .026);
    const x = b - .057, y = -h * .12;
    bar(metal, x, y, .089, .044, .118, .016);
    bar(metal, x, y + .026, .11, .026, .033, .044);
    bar(metal, x - .041, y + .026, .139, .104, .021, .022);
  }
  bar(stone, 0, -h / 2 - .04, .08, w + .15, .068, .22);
  bar(enamel, 0, -h / 2 - .09, .07, w + .09, .033, .14);
  bar(metal, 0, h / 2 + .081, .157, w + .18, .026, .028);
  const linen = new T.MeshStandardMaterial({color: textile, roughness: .98, side: T.DoubleSide});
  for (const side of [-1, 1]) {
    const panelWidth = Math.min(.57, w * .135);
    const panel = new T.Mesh(curtains(panelWidth, h + .09, -side), linen);
    const drawnWidth = w / 2 + .05;
    const drawn = curtains(drawnWidth, h + .09, -side, true);
    panel.geometry.morphAttributes.position = [drawn.attributes.position];
    panel.geometry.morphAttributes.normal = [drawn.attributes.normal];
    panel.updateMorphTargets();
    panel.name = label + ' gathered drape';
    panel.position.set(side * (w / 2 + .045), .012, .153);
    group.add(panel);
    // The carriers follow the heading along the rod as the fabric unfolds.
    const clips = new T.InstancedMesh(unit, metal, 6);
    clips.name = label + ' curtain carriers';
    const clip = new T.Object3D();
    clip.scale.set(.016, .048, .018);
    function setDraw(fraction) {
      panel.morphTargetInfluences[0] = fraction;
      const span = T.MathUtils.lerp(panelWidth, drawnWidth, fraction);
      for (let i = 0; i < clips.count; i++) {
        clip.position.set(panel.position.x - side * i * span / 5, h / 2 + .06, .158);
        clip.updateMatrix();
        clips.setMatrixAt(i, clip.matrix);
      }
      clips.instanceMatrix.needsUpdate = true;
      clips.computeBoundingSphere();
    }
    panel.userData.setDraw = setDraw;
    setDraw(0);
    group.add(clips);
  }
  for (const [material, parts] of batches) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.name = label + ' ' + (material === metal ? 'hardware' : material === rubber ? 'glazing seals'
      : material === stone ? 'sill' : 'sashes and reveals');
    group.add(mesh);
    parts.forEach(part => part.dispose());
  }
}

export function refineWindows(root) {
  const apartment = root.getObjectByName('Window glass');
  // Mount the television on the solid wall left of the apartment window.
  // The source screen was behind its frame and both crossed the right sash.
  const tvFrame = root.getObjectByName('TV frame');
  const tvScreen = root.getObjectByName('TV screen');
  if (apartment && tvFrame && tvScreen) {
    tvFrame.position.x = tvScreen.position.x = -2.28;
    tvScreen.position.z = tvFrame.position.z + .052;
  }
  const originalSuite = root.getObjectByName('Penthouse window glass');
  const imported = root.getObjectByName('Penthouse window view');
  for (const o of root.children) {
    if ((apartment && /^(Curtain pleat|Window frame|Window rail|Window sill\.001)(\.\d+)?$/.test(o.name))
      || (originalSuite && (/^Penthouse curtain /.test(o.name) || o.name === 'Window sill'))) {
      o.visible = false;
      o.userData.collidable = false;
    }
  }
  dressWindow(root, {label: 'Apartment', pane: apartment, bays: 2, finish: 0xe3d9c4, textile: 0xc7b59f});
  const divisions = root.children.filter(o => /^Ballroom mullion(?:\.\d+)?$/.test(o.name))
    .map(o => o.position.x).sort((a, b) => a - b);
  dressWindow(root, {label: 'Ballroom', pane: root.getObjectByName('Ballroom window wall'),
    divisions, finish: 0x776751, textile: 0x987452});
  dressWindow(root, {label: 'Suite', pane: imported || originalSuite, imported: !!imported,
    bays: 4, finish: 0x514b42, textile: 0xd7cabe});
}
