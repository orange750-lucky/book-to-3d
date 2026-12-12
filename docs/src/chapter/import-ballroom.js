import * as T from '../../vendor/three/three.module.js';

const bounds = object => new T.Box3().setFromObject(object);

// Bake the Sketchfab hierarchy into metres while retaining its UVs and materials.
function extract(source, name, singleChair = false) {
  const mesh = source.getObjectByName(name);
  let geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  if (singleChair) {
    // The end chair facing -Z is isolated beyond z=1.35 on both merged meshes.
    const positions = geometry.attributes.position;
    const indices = [];
    const index = geometry.index;
    for (let i = 0; i < (index?.count ?? positions.count); i += 3) {
      const a = index ? index.getX(i) : i;
      if (positions.getZ(a) > 1.35) {
        indices.push(a, index ? index.getX(i + 1) : i + 1, index ? index.getX(i + 2) : i + 2);
      }
    }
    geometry.setIndex(indices);
    geometry = geometry.toNonIndexed();
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const result = new T.Mesh(geometry, mesh.material);
  result.name = name;
  return result;
}

function groundAndCenter(group) {
  const box = bounds(group);
  const center = box.getCenter(new T.Vector3());
  for (const mesh of group.children) mesh.position.set(-center.x, -box.min.y, -center.z);
}

// A narrow folded runner leaves the wood rim and all four place settings visible.
function linenRunner() {
  const rows = [[-.944, -.19], [-.94, -.024], [-.927, 0], [.927, 0], [.94, -.024], [.944, -.19]];
  const vertices = [], faces = [];
  for (const [z, y] of rows) {
    for (let i = 0; i <= 8; i++) {
      const fold = Math.cos(i * Math.PI / 2);
      vertices.push((i / 8 - .5) * .47, y + .001 * fold, z + Math.sign(z) * -y * .065 * fold);
    }
  }
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < 8; i++) {
      const a = j * 9 + i;
      faces.push(a, a + 9, a + 1, a + 1, a + 9, a + 10);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const cloth = new T.Mesh(geometry, new T.MeshStandardMaterial({color: 0xfaf5eb, roughness: 1, side: T.DoubleSide}));
  cloth.name = 'Ivory linen runner';
  return cloth;
}

function whiteBlossoms() {
  const petals = new T.InstancedMesh(new T.SphereGeometry(1, 8, 5),
    new T.MeshStandardMaterial({color: 0xfffaf0, roughness: .86}), 45);
  const pose = new T.Object3D();
  for (let i = 0; i < 9; i++) {
    const theta = i * 2.4, radius = .045 * Math.sqrt(i);
    for (let k = 0; k < 5; k++) {
      const angle = k * 2 * Math.PI / 5 + theta;
      pose.position.set(radius * Math.cos(theta) + .025 * Math.cos(angle),
        .11 - .008 * i, radius * Math.sin(theta) + .025 * Math.sin(angle));
      pose.rotation.set(.35, -angle, .3);
      pose.scale.set(.039, .018, .026);
      pose.updateMatrix();
      petals.setMatrixAt(i * 5 + k, pose.matrix);
    }
  }
  petals.name = 'White garden spray';
  return petals;
}

function softShade() {
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const falloff = Math.max(0, 1 - Math.hypot(x - 15.5, y - 15.5) / 15.5);
    pixels.set([94, 72, 47, Math.round(86 * falloff ** 2)], (y * 32 + x) * 4);
  }
  const map = new T.DataTexture(pixels, 32, 32);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const shade = new T.Mesh(new T.PlaneGeometry(.44, .54),
    new T.MeshBasicMaterial({map, transparent: true, depthWrite: false}));
  shade.name = 'Soft vase shadow';
  shade.rotation.x = -Math.PI / 2;
  return shade;
}

function landscapeScreen(width, height) {
  const picture = new T.Group();
  picture.name = 'Luminous landscape projection';
  function layer(geometry, color, z) {
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({color, toneMapped: false}));
    mesh.position.z = z;
    picture.add(mesh);
    return mesh;
  }
  layer(new T.PlaneGeometry(width, height), 0xffedcc, 0);
  const sun = layer(new T.CircleGeometry(height * .13, 32), 0xfffceb, .001);
  sun.position.set(width * .23, height * .22, .001);
  for (const [j, color] of [0xd3dcd3, 0xb6cbc2, 0x93b2aa].entries()) {
    const shape = new T.Shape();
    shape.moveTo(-width / 2, -height / 2);
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const ridge = .12 * Math.sin(t * 9 + j * 2) + .05 * Math.cos(t * 22 + j);
      shape.lineTo((t - .5) * width, (ridge + .02 - j * .14) * height);
    }
    shape.lineTo(width / 2, -height / 2);
    shape.closePath();
    layer(new T.ShapeGeometry(shape), color, .003 + j * .003);
  }
  return picture;
}

function dressRoom(root) {
  const decor = new T.Group();
  decor.name = 'Ballroom architectural details';
  decor.userData.collidable = false;
  root.add(decor);
  const brass = new T.MeshStandardMaterial({color: 0xb18a52, metalness: .48, roughness: .35});
  const enamel = new T.MeshStandardMaterial({color: 0xefe4cf, emissive: 0xffead0, emissiveIntensity: .13, roughness: .72});
  const silk = new T.MeshStandardMaterial({color: 0xf3e8d6, roughness: .86, side: T.DoubleSide});
  const opal = new T.MeshStandardMaterial({color: 0xffedce, emissive: 0xffcf87, emissiveIntensity: .8});
  const cube = new T.BoxGeometry();
  const globe = new T.SphereGeometry(1, 16, 12);
  function add(name, geometry, material, x, y, z, w, h, d) {
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    decor.add(mesh);
    return mesh;
  }
  const plaster = new T.MeshStandardMaterial({
    color: 0xf9f0de, emissive: 0xffefd9, emissiveIntensity: .46, roughness: .95
  });
  const floor = root.getObjectByName('Ballroom floor');
  floor.material = new T.MeshStandardMaterial({color: 0xd9c7ae, roughness: .82});
  const glazing = root.getObjectByName('Ballroom window wall');
  glazing.material = new T.MeshStandardMaterial({
    color: 0xe0e9e3, emissive: 0xfff0d9, emissiveIntensity: .36, roughness: .42
  });
  const hall = bounds(floor);
  const width = hall.max.x - hall.min.x;
  const depth = hall.max.z - hall.min.z;
  add('Continuous plaster ceiling', cube, plaster, 0, -2.80, 0, width, .08, depth);
  for (const side of [-1, 1]) {
    add('End frieze', cube, plaster, 0, -3.16, side * (depth / 2 - .04), width, .72, .10);
    add('Side frieze', cube, plaster, side * (width / 2 - .04), -3.16, 0, .10, .72, depth);
  }
  for (const o of root.children) {
    if (/^Ballroom (back wall|right wall|left wall|front wall|wall panel)/.test(o.name)) o.material = enamel;
    if (/^Ceiling coffer /.test(o.name)) o.material = plaster;
  }
  const runner = linenRunner();
  const sprays = whiteBlossoms();
  const shade = softShade();
  for (const vase of root.children.filter(o => /^Banquet flowers /.test(o.name))) {
    const {x, y, z} = vase.position;
    const cloth = runner.clone();
    cloth.position.set(x, y + .004, z);
    decor.add(cloth);
    const contact = shade.clone();
    contact.position.set(x, y + .008, z);
    decor.add(contact);
    const floorShade = shade.clone();
    floorShade.name = 'Ballroom contact rug'; // Floor-level shading is walk support in setup.
    floorShade.position.set(x, hall.max.y + .012, z);
    floorShade.scale.set(6.3, 3.7, 1);
    decor.add(floorShade);
    const blooms = sprays.clone();
    blooms.position.set(x, y + .43, z);
    decor.add(blooms);
  }
  // Shallow wall panels and globe sconces leave the entrance and window bank clear.
  for (const z of [-4, -1.35, 1.35, 4]) {
    add('Recessed enamel panel', cube, enamel, 11.89, -5.65, z, .065, 3.5, 2.4);
    for (const edge of [-1, 1]) {
      add('Vertical brass bead', cube, brass, 11.85, -5.65, z + edge * 1.12, .04, 3.32, .025);
      add('Horizontal brass bead', cube, brass, 11.85, -5.65 + edge * 1.65, z, .04, .025, 2.26);
    }
    add('Sconce bracket', cube, brass, 11.74, -5.15, z, .26, .06, .12);
    add('Opal globe', globe, opal, 11.63, -4.98, z, .15, .18, .15);
  }
  const backdrop = bounds(root.getObjectByName('Stage backdrop'));
  const center = backdrop.getCenter(new T.Vector3());
  const size = backdrop.getSize(new T.Vector3());
  const pleats = new T.PlaneGeometry(1, 1, 96, 1);
  const points = pleats.attributes.position;
  for (let i = 0; i < points.count; i++) {
    points.setZ(i, .07 * Math.cos(24 * Math.PI * points.getX(i)));
  }
  pleats.computeVertexNormals();
  const front = backdrop.max.z + .1;
  add('Pleated stage curtain', pleats, silk, center.x, center.y, front, size.x, size.y, 1);
  add('Stage curtain cornice', cube, brass, center.x, backdrop.max.y, front + .04, size.x + .1, .09, .22);
  for (const side of [-1, 1]) {
    add('Curtain border', cube, brass, center.x + side * (size.x / 2 - .12), center.y, front + .08, .045, size.y, .025);
  }
  const screenWidth = size.x * .88;
  const screenHeight = screenWidth * 9 / 16;
  const screenZ = front + .13;
  add('Projection frame', cube, brass, center.x, center.y + .12, screenZ,
    screenWidth + .08, screenHeight + .08, .05);
  const projection = landscapeScreen(screenWidth, screenHeight);
  projection.position.set(center.x, center.y + .12, screenZ + .031);
  decor.add(projection);
  for (const [x, z, intensity, reach] of [[center.x, -3.8, 17, 7], [-3, 1, 23, 11]]) {
    const lamp = new T.PointLight(0xffddac, intensity, reach);
    lamp.position.set(x, -3.65, z);
    decor.add(lamp);
    // Setup suppresses GLB lights during registration. Keep the live fixtures in the scene.
    if (root.parent?.isScene) root.parent.attach(lamp);
  }
}

function fitSuiteDining(root, banquetTable, floor) {
  const original = root.getObjectByName('Suite dining table');
  const center = bounds(original).getCenter(new T.Vector3());
  const model = banquetTable.clone();
  model.name = original.name;
  model.position.set(center.x, floor, center.z);
  original.removeFromParent();
  root.add(model);
  const surface = bounds(model).max.y;
  const ceiling = bounds(root.getObjectByName('Penthouse imported ceiling')).min.y;
  for (const object of [...root.children]) {
    if (/^Suite dining table leg(?:\.|$)/.test(object.name)) object.removeFromParent();
    if (/^Suite (place plate|glass) /.test(object.name)) {
      object.position.y += surface - bounds(object).min.y;
    }
    if (object.name.startsWith('Suite pendant cord ')) {
      const shade = root.getObjectByName(object.name.replace(' cord ', ' shade '));
      const attachment = bounds(shade).max.y;
      const cord = bounds(object);
      // The GLB cylinder is rotated so its local Z axis runs vertically.
      object.scale.z *= (ceiling - attachment) / (cord.max.y - cord.min.y);
      object.position.y += attachment - bounds(object).min.y;
    }
  }
}

export function installBallroom(root, source, chairs) {
  source.updateWorldMatrix(true, true);
  const chair = new T.Group();
  chair.add(extract(source, 'seat_Leather_0', true), extract(source, 'seat_Material5_0', true));
  groundAndCenter(chair);
  const suiteFloor = bounds(root.getObjectByName('Penthouse woven carpet')).max.y;
  const cushionProbe = new T.Raycaster(new T.Vector3(0, bounds(chair).max.y + 1, 0), new T.Vector3(0, -1, 0));
  const cushionHeight = cushionProbe.intersectObject(chair)[0].point.y;
  for (const group of chairs) {
    const inSuite = group.name.startsWith('Suite chair ');
    if (!inSuite && !group.name.startsWith('Ballroom chair ')) continue;
    const seat = group.userData.seat;
    const model = chair.clone();
    model.name = 'Upholstered dining chair';
    // Keep the established ballroom model scale for both rooms.
    model.scale.setScalar(seat.height / .56);
    model.rotation.y = seat.yaw;
    const support = inSuite ? suiteFloor : seat.floor;
    model.position.y = support - group.position.y;
    if (inSuite) seat.height = support - seat.floor + cushionHeight * model.scale.y;
    group.clear();
    group.add(model);
  }

  const table = new T.Group();
  table.add(extract(source, 'table_Material5001_0'));
  groundAndCenter(table);
  const size = bounds(table).getSize(new T.Vector3());
  const bouquet = new T.Group();
  bouquet.add(...['vase_grey001_0', 'flower_leaf1_0', 'flower_leaf2_0'].map(name => extract(source, name)));
  groundAndCenter(bouquet);
  const floor = bounds(root.getObjectByName('Ballroom floor')).max.y;
  const tables = root.children.filter(o => /^Banquet table \d+$/.test(o.name));
  const furniture = new T.Group();
  furniture.name = 'Imported banquet tables';
  root.add(furniture);
  for (const original of tables) {
    const number = original.name.split(' ').pop();
    const cloth = root.getObjectByName('Table cloth ' + number);
    const surface = bounds(cloth);
    const center = surface.getCenter(new T.Vector3());
    const model = table.clone();
    model.name = original.name;
    model.rotation.y = Math.PI / 2;
    model.scale.set(1.86 / size.x, (surface.max.y - floor) / size.y, 2.26 / size.z);
    model.position.set(center.x, floor, center.z);
    furniture.add(model);
    const flowers = bouquet.clone();
    flowers.name = 'Banquet flowers ' + number;
    flowers.scale.setScalar(1.2);
    flowers.position.set(center.x, surface.max.y, center.z);
    root.add(flowers);
    original.removeFromParent();
    cloth.removeFromParent();
    root.getObjectByName('Banquet table pedestal ' + number)?.removeFromParent();
    root.getObjectByName('Centrepiece ' + number)?.removeFromParent();
  }
  fitSuiteDining(root, furniture.children[0], suiteFloor);
  dressRoom(root);
  root.updateWorldMatrix(true, true);
}
