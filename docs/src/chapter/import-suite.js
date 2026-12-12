import * as T from '../../vendor/three/three.module.js';

const floor = 8;
const scale = .30;

// The export batches furniture by material. The gaps between objects in its
// measured coordinates let us extract whole triangles and retain the baked UVs.
function furniturePart(source, meshName, name, include) {
  const original = source.getObjectByName(meshName);
  const geometry = original.geometry.index
    ? original.geometry.toNonIndexed() : original.geometry.clone();
  geometry.applyMatrix4(original.matrixWorld);
  const positions = geometry.attributes.position;
  const corners = [];
  for (let i = 0; i < positions.count; i += 3) {
    if (include(positions.getX(i), positions.getZ(i))) corners.push(i, i + 1, i + 2);
  }
  const part = new T.BufferGeometry();
  for (const [key, attribute] of Object.entries(geometry.attributes)) {
    const copy = new T.Float32BufferAttribute(corners.length * attribute.itemSize, attribute.itemSize);
    corners.forEach((index, i) => copy.copyAt(i, attribute, index));
    part.setAttribute(key, copy);
  }
  part.computeBoundingBox();
  const mesh = new T.Mesh(part, original.material);
  mesh.name = name;
  mesh.scale.setScalar(scale);
  mesh.position.set(-3.65, floor - part.boundingBox.min.y * scale, 2.05);
  mesh.updateMatrixWorld();
  return mesh;
}

// Bake the exporter hierarchy before fitting finishes to the hotel shell.
function finishMesh(original, name) {
  const mesh = new T.Mesh(original.geometry.clone().applyMatrix4(original.matrixWorld), original.material);
  mesh.name = name;
  return mesh;
}

function fit(object, center, dimensions) {
  const bounds = new T.Box3().setFromObject(object);
  const size = bounds.getSize(new T.Vector3());
  const middle = bounds.getCenter(new T.Vector3());
  object.scale.set(...dimensions.map((dimension, i) => dimension ? dimension / size.getComponent(i) : 1));
  object.position.fromArray(center).sub(middle.multiply(object.scale));
  return object;
}

function architecture(source) {
  const finish = (id, name) => finishMesh(source.getObjectByName(id), name);
  const back = new T.Group();
  back.name = 'Penthouse imported window wall';
  back.add(finish('Cube_Material003_0', 'Penthouse window frame'),
    finish('Cube003_Material002_0', 'Penthouse back wall finish'));
  // The exterior image has an exporter-dependent Unicode node name.
  source.traverse(mesh => {
    if (mesh.isMesh && mesh.material.name === '8_20260512190452') {
      back.add(finishMesh(mesh, 'Penthouse window view'));
    }
  });
  fit(back, [0, 10, -3.69], [15.94, 3.98, .34]);

  const ceiling = finish('Plane004_Material002_0', 'Penthouse imported ceiling');
  fit(ceiling, [0, 11.98, 0], [15.96, 0, 7.94]);
  const panel = finish('Plane003_Material002_0', 'Penthouse side wall finish');
  fit(panel, [7.88, 10, 0], [0, 3.96, 7.90]);

  const carpet = finish('Cube001_Material006_0', 'Penthouse woven carpet');
  fit(carpet, [0, 8.009, 0], [15.92, .014, 7.88]);
  const threads = new Uint8Array(8 * 8 * 4);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const lift = ((x >> 1) + (y >> 1)) % 2 ? x % 2 : y % 2;
      threads.set(lift ? [166, 151, 132, 255] : [132, 119, 105, 255], (8 * y + x) * 4);
    }
  }
  const weave = new T.DataTexture(threads, 8, 8);
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.colorSpace = T.SRGBColorSpace;
  weave.generateMipmaps = true;
  weave.minFilter = T.LinearMipmapLinearFilter;
  weave.magFilter = T.LinearFilter;
  weave.needsUpdate = true;
  carpet.material = carpet.material.clone();
  carpet.material.color.set(0xffffff);
  carpet.material.map = weave;
  carpet.material.roughness = 1;
  const points = carpet.geometry.attributes.position;
  const uv = new T.Float32BufferAttribute(points.count * 2, 2);
  for (let i = 0; i < points.count; i++) {
    uv.setXY(i, points.getX(i) * carpet.scale.x * 6, points.getZ(i) * carpet.scale.z * 6);
  }
  carpet.geometry.setAttribute('uv', uv);

  const lamps = furniturePart(source, 'material003_Material012_0', 'Penthouse pendant lights',
    (x, z) => x > 0 && z < 0);
  lamps.position.y = 11.98 - lamps.geometry.boundingBox.max.y * .19;
  lamps.scale.y = .19;
  return [back, panel, ceiling, carpet, lamps];
}

function surfaceAt(mesh, x, z) {
  const probe = new T.Vector3(x, 25, z).applyMatrix4(mesh.matrix);
  const ray = new T.Raycaster(probe, new T.Vector3(0, -1, 0));
  return ray.intersectObject(mesh, false)[0].point;
}

export function installSuite(root, source) {
  source.updateWorldMatrix(true, true);
  const upholstery = 'material_Material004_0';
  const sofa = furniturePart(source, upholstery, 'Penthouse sofa imported', (x, z) => x < 12 && z < -9);
  const table = furniturePart(source, upholstery, 'Penthouse coffee table', (x, z) => z > -9);
  // Give the selected tea service a full setting beside the baked tabletop objects.
  table.scale.z *= 1.16;
  table.position.z += .37;
  table.updateMatrixWorld();
  const tv = furniturePart(source, 'material001_Material009_0', 'Penthouse media console', (x, z) => z < 2);
  const plant = furniturePart(source, 'material002_Material011_0', 'Penthouse lounge plant', x => x < 0);

  const cabinet = furniturePart(source, upholstery, 'Penthouse oak sideboard', x => x > 12);
  cabinet.position.z += .12;
  const sideTable = furniturePart(source, 'material002_Material011_0', 'Penthouse occasional table',
    (x, z) => x > 0 && z < -9);
  const finishes = architecture(source);

  // Sample the actual cushions before parenting, in the building's local frame.
  const seats = [-5, -1, 3, 7].map((x, i) => {
    const anchor = new T.Object3D();
    anchor.name = '套房沙发座位 ' + (i + 1);
    anchor.position.copy(surfaceAt(sofa, x, -10.2));
    anchor.userData.seat = {floor, height: anchor.position.y - floor, yaw: Math.PI, fixed: true};
    return anchor;
  });
  const teaSpot = surfaceAt(table, 1.6, -6.52);
  const oldFurniture = [];
  root.traverse(object => {
    // This hotel's walnut panel sits between the imported view and the new glazing.
    if (object.name === 'Suite patterned wall panel'
        || /^Penthouse (sofa |cushion |arm |coffee table$|table leg(?:\.|$)|rug$|TV |wall art$|curtain |window glass$)/.test(object.name)
        || /^(Bar (backsplash|cabinet|counter|front|stool)|Wall panel|Window sill)(?:\.\d+)?$/.test(object.name)
          && object.position.y >= floor && object.position.y < floor + 4) {
      oldFurniture.push(object);
    }
  });
  oldFurniture.forEach(object => object.removeFromParent());

  // End the hinge-side wall at the jamb. Its original edge intersects the
  // thickness of the leaf during the last third of the inward swing.
  const wing = root.getObjectByName('Penthouse front wall L');
  if (wing) {
    const width = new T.Box3().setFromObject(wing).getSize(new T.Vector3()).x;
    wing.scale.x *= 6.4 / width;
    wing.position.x = -4.8;
    wing.name = 'Penthouse hinge-side wall';
  }
  root.add(sofa, table, tv, plant, cabinet, sideTable, ...finishes, ...seats);

  const tea = root.getObjectByName('Selected floral tea service');
  if (tea) {
    // Selected props are centered horizontally and grounded at their origin.
    tea.parent.worldToLocal(root.localToWorld(teaSpot));
    tea.position.copy(teaSpot);
    tea.position.y += .002;
  }
  root.updateMatrixWorld(true);
  return seats;
}
