import * as T from '../../vendor/three/three.module.js';

const unitBox = new T.BoxGeometry();
const bronze = new T.MeshStandardMaterial({color: 0xb69761, metalness: .55, roughness: .34});
const nickel = new T.MeshStandardMaterial({color: 0xadb1ac, metalness: .60, roughness: .38});
const walnut = new T.MeshStandardMaterial({color: 0x5a4031, roughness: .62});
const satin = new T.MeshStandardMaterial({color: 0x697378, metalness: .48, roughness: .48});

// Lay out the joinery in metres. The GLB stores dimensions in the leaf's scale.
function detailLeaf(leaf, drawFace) {
  if (leaf.children.some(o => o.name === 'Door fittings')) return;
  leaf.geometry.computeBoundingBox();
  const box = leaf.geometry.boundingBox;
  const size = box.getSize(new T.Vector3()).multiply(leaf.scale);
  const fittings = new T.Group();
  fittings.name = 'Door fittings';
  fittings.position.copy(box.getCenter(new T.Vector3()));
  fittings.scale.set(1 / leaf.scale.x, 1 / leaf.scale.y, 1 / leaf.scale.z);
  // Picking passes through to the original leaf and its registered action.
  fittings.userData.collidable = false;
  leaf.add(fittings);

  // Batch repeated rails and hardware by finish, across both faces of this leaf.
  const batches = new Map();
  for (const side of [-1, 1]) {
    function block(material, x, y, offset, width, height, depth) {
      const center = new T.Vector3(x, y, side * (size.z / 2 + offset + depth / 2));
      const matrix = new T.Matrix4().makeScale(width, height, depth).setPosition(center);
      if (!batches.has(material)) batches.set(material, []);
      batches.get(material).push(matrix);
    }
    drawFace(block, size.x, size.y);
  }
  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(unitBox, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.name = leaf.name + ' fittings';
    mesh.raycast = () => {};
    fittings.add(mesh);
  }
}

const cream = new T.MeshStandardMaterial({color: 0xf1e4c9, roughness: .52});
// A repeating etched-grain tile. Both faces use the same metre-based UVs
// from the extrusion, so the grain stays the same size on all four panes.
function frostGrain() {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  let seed = 137;
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const grain = 208 + (seed >>> 24) * 47 / 255;
    pixels.set([grain, grain, grain, 255], i);
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(1.8, 1.8);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.colorSpace = T.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const grain = frostGrain();
const frost = new T.MeshPhysicalMaterial({
  color: 0xd8e9e5, roughness: .66, transmission: .48, map: grain, bumpMap: grain, bumpScale: .003, thickness: .018, ior: 1.48
});

function arch(width, bottom, top, rise) {
  const path = new T.Shape(), r = width / 2;
  path.moveTo(-r, bottom);
  path.lineTo(r, bottom);
  path.lineTo(r, top - rise);
  path.absellipse(0, top - rise, r, rise, 0, Math.PI, false);
  path.closePath();
  return path;
}

function solid(shape, depth, material) {
  return new T.Mesh(new T.ExtrudeGeometry(shape, {depth, bevelEnabled: false, curveSegments: 20}), material);
}

function block(parent, name, material, x, y, z, w, h, d) {
  const mesh = new T.Mesh(unitBox, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function buildLeaf(hinge, name, direction, width, height, paired) {
  const thickness = .078, center = direction * width / 2;
  const outline = paired ? new T.Shape([
    new T.Vector2(-width/2, 0), new T.Vector2(width/2, 0),
    new T.Vector2(width/2, height), new T.Vector2(-width/2, height)
  ]) : arch(width, 0, height, width / 2);
  const light = arch(width - .22, .85, height - .13, (width - .22) / 2);
  outline.holes.push(light);
  const frame = solid(outline, thickness, cream);
  frame.name = name;
  frame.position.x = center;
  hinge.add(frame);
  const pane = solid(light, .018, frost);
  pane.name = name + ' frosted glass';
  pane.position.set(center, 0, (thickness - .018) / 2);
  hinge.add(pane);
  const radius = (width - .22) / 2, spring = height - .13 - radius;
  const middle = (spring + .85) / 2, paneZ = thickness / 2;
  for (const y of [middle, spring]) {
    block(hinge, name + ' glazing rail', cream, center, y, paneZ, 2*radius, .034, .038);
  }
  block(hinge, name + ' central mullion', cream, center, (.85 + spring)/2,
    paneZ, .032, spring - .85, .038);
  for (const sign of [-1, 1]) {
    const angle = sign * Math.PI/4;
    const bar = block(hinge, name + ' fanlight bar', cream,
      center - Math.sin(angle)*radius/2, spring + Math.cos(angle)*radius/2,
      paneZ, .026, radius, .038);
    bar.rotation.z = angle;
  }
  const latch = direction * (width - .12);
  for (const side of [-1, 1]) {
    const face = side < 0 ? 0 : thickness;
    block(hinge, name + ' backplate', bronze, latch, 1.12, face + side*.012, .068, .21, .024);
    block(hinge, name + ' spindle', bronze, latch, 1.15, face + side*.048, .032, .032, .048);
    block(hinge, name + ' lever', bronze, latch-direction*.065, 1.15, face+side*.09, .164, .034, .036);
    block(hinge, name + ' raised panel', cream, center, .43, face+side*.009, width-.24, .55, .018);
  }
  // The leaf sits inside the jamb; spatial coordinates alone put both faces
  // in the same light volume. Record the side of the actual rotating slab.
  const finishes = new Map();
  for (const part of hinge.children) {
    if (!finishes.has(part.material)) {
      const finish=part.material.clone();
      finish.userData.entrySurface=part===pane?'glass':'opaque';
      finishes.set(part.material,finish);
    }
    part.material=finishes.get(part.material);
    part.geometry=part.geometry.clone();
    part.updateMatrix();
    const positions=part.geometry.attributes.position;
    const vertex=new T.Vector3(), side=new Float32Array(positions.count);
    for(let i=0;i<positions.count;i++){
      vertex.fromBufferAttribute(positions,i).applyMatrix4(part.matrix);
      side[i]=T.MathUtils.smoothstep(vertex.z,thickness*.44,thickness*.56);
    }
    part.geometry.setAttribute('entrySide',new T.BufferAttribute(side,1));
  }
  hinge.userData.doorGrip = [latch, 1.15, thickness/2];
}

function fitEntry(root, room, leftWall, rightWall) {
  const prefix = room + ' entry door', hinge = root.getObjectByName(prefix + ' hinge');
  if (!hinge || hinge.userData.doorGrip) return;
  const leaf = hinge.getObjectByName(prefix + ' door');
  const slab = new T.Box3().setFromObject(leaf);
  const left = root.getObjectByName(leftWall), right = root.getObjectByName(rightWall);
  const l = new T.Box3().setFromObject(left), r = new T.Box3().setFromObject(right);
  const paired = room === 'Ballroom';
  const center = (slab.min.x + slab.max.x) / 2;
  const floor = slab.min.y, height = paired ? 3.1 : 2.68;
  const opening = paired ? slab.max.x - slab.min.x : 1.38;
  const reveal = .012, x0 = center - opening/2, x1 = center + opening/2;
  const wallZ = (l.min.z + l.max.z)/2, depth = l.max.z-l.min.z;
  hinge.clear();
  for (const suffix of [' jamb L', ' jamb R', ' transom']) root.getObjectByName(prefix+suffix)?.removeFromParent();
  // The corridor slabs already continue beneath the exported 14 cm sill.
  root.getObjectByName(prefix + ' threshold')?.removeFromParent();
  if (room === 'Penthouse') {
    const carpet = root.getObjectByName('Penthouse woven carpet');
    const edge = new T.Box3().setFromObject(carpet);
    const rise = edge.max.y - floor;
    // Bind the raised carpet edge down to the corridor over a 1:16 bevel.
    const run = rise * 16;
    const geometry = new T.PlaneGeometry(opening, Math.hypot(run, rise));
    const binding = new T.Mesh(geometry, carpet.material);
    binding.name = 'Penthouse carpet threshold';
    binding.rotation.x = -Math.PI/2 + Math.atan2(rise, run);
    binding.position.set(center, floor + rise/2, edge.max.z + run/2);
    root.add(binding);
  }

  // Match the existing plaster wall on both sides and across the head.
  for (const [a,b] of [[l.max.x,x0],[x1,r.min.x]]) {
    if (b-a > .001) block(root, room+' doorway return', left.material,
      (a+b)/2, (floor+l.max.y)/2, wallZ, b-a, l.max.y-floor, depth);
  }
  const head = floor + .03 + height + reveal;
  block(root, room+' doorway header', left.material, center,(head+l.max.y)/2,wallZ,
    opening,l.max.y-head,depth);
  if (!paired) {
    // Fill the corners above the arched opening with the same radius as the leaf.
    const radius = opening/2, spring = head-radius;
    for (const sign of [-1,1]) {
      const shape = new T.Shape();
      shape.moveTo(0, radius);
      shape.lineTo(sign*radius, radius);
      shape.lineTo(sign*radius, 0);
      shape.absarc(0,0,radius,sign>0?0:Math.PI,Math.PI/2,sign<0);
      shape.closePath();
      const corner = solid(shape,depth,left.material);
      corner.name = room+' arch surround';
      corner.position.set(center,spring,l.min.z);
      root.add(corner);
    }
  }
  const width = paired ? opening/2 - 1.5*reveal : opening - 2*reveal;
  hinge.position.set(x0+reveal, floor+.03, l.min.z-.08);
  buildLeaf(hinge, prefix+' door', 1, width, height, paired);
  if (paired) {
    const other = new T.Group();
    other.name = prefix+' right hinge';
    other.position.set(x1-reveal,hinge.position.y,hinge.position.z);
    root.add(other);
    buildLeaf(other,prefix+' right door',-1,width,height,true);
  }
}

function landingDoor(block, w, h, edge) {
  // Keep the sliding leaves flush at the meeting stile and the shaft pocket.
  block(satin, 0, 0, 0, w * .88, h * .94, .005);
  block(nickel, edge * w * .475, 0, 0, .018, h * .96, .008);
  block(nickel, 0, -h * .414, .005, w * .88, h * .074, .004);
  for (const y of [-.18, .18]) block(nickel, 0, h * y, .005, w * .88, .009, .002);
}

function cabinetDoor(block, w, h, edge) {
  block(walnut, 0, 0, 0, w * .88, h * .82, .009);
  const x = edge * w * .34;
  for (const y of [-.09, .09]) block(bronze, x, y * h, .009, .014, .014, .022);
  block(bronze, x, 0, .031, .016, h * .18 + .014, .012);
}

export function refineDoors(root) {
  fitEntry(root, 'Apartment', 'Apartment front wall left', 'Apartment front wall right');
  fitEntry(root, 'Penthouse', 'Penthouse hinge-side wall', 'Penthouse front wall R');
  fitEntry(root, 'Ballroom', 'Ballroom front wall L', 'Ballroom front wall R');
  root.traverse(leaf => {
    if (!leaf.isMesh) return;
    const landing = /^Elevator (left|right) door (?:-8|0|8)\.0$/.exec(leaf.name);
    if (landing) {
      detailLeaf(leaf, (block, w, h) => landingDoor(block, w, h, landing[1] === 'left' ? 1 : -1));
    }
    const cabinet = /^Console door(?:\.(\d+))?$/.exec(leaf.name);
    if (cabinet) {
      const edge = Number(cabinet[1] || 0) % 2 === 0 ? 1 : -1;
      detailLeaf(leaf, (block, w, h) => cabinetDoor(block, w, h, edge));
    }
  });
}
