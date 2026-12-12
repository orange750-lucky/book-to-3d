import * as T from '../../vendor/three/three.module.js';

import {mergeGeometries} from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

const unit = new T.BoxGeometry();
function finish(color, roughness, metalness = 0) {
  return new T.MeshStandardMaterial({color, roughness, metalness});
}
const plaster = finish(0xded5c4, .92);
const stone = finish(0xb5aa96, .70);
const oak = finish(0x69503f, .59);
const bronze = finish(0xb79b6d, .36, .52);
const deepGreen = finish(0x455752, .78);
const shaft = finish(0x514c46, .95);
const diffuser = new T.MeshStandardMaterial({
  color: 0xf6e9d0, emissive: 0xffddaa, emissiveIntensity: .48, roughness: .65
});

function block(parent, name, mat, x, y, z, width, height, depth) {
  const mesh = new T.Mesh(unit, mat);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  parent.add(mesh);
  return mesh;
}

// UV units are metres. One veneer repeat represents a .64 × 1.84 m leaf;
// nickel repeats over .32 m, with sub-millimetre lines along the polish.
function surfaceMap(wood) {
  const w = 256, h = 512, data = new Uint8Array(w*h*4);
  let seed = 1923;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
  const tau = 2*Math.PI;
  for (let y=0; y<h; y++) {
    const v = tau*y/h, scratch = random()-.5;
    for (let x=0; x<w; x++) {
      const u = tau*x/w, pore = random()-.5;
      const curl = .24*Math.sin(v)+.085*Math.sin(2*v+u)+.04*Math.sin(4*v-u);
      const grain = u+curl;
      const tone = wood
        ? 211+13*Math.sin(3*grain)+8*Math.sin(17*grain)-25*Math.pow(.5+.5*Math.cos(38*grain),7)+9*pore
        : 219+25*scratch+6*Math.sin(3*u+v)+7*pore;
      const i = (y*w+x)*4;
      data[i]=tone; data[i+1]=tone; data[i+2]=tone; data[i+3]=255;
    }
  }
  const map = new T.DataTexture(data,w,h);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(wood ? 1/.64 : 1/.32, wood ? 1/1.84 : 1/.32);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const veneer = finish(0xa27956,.52);
veneer.map = veneer.bumpMap = surfaceMap(true);
veneer.bumpScale = .0007;
const satin = finish(0xb1a58d,.43,.54);
satin.map = satin.roughnessMap = surfaceMap(false);

// Bake each piece in parent-local metres, then draw once per finish.
// These shallow surface details share the collision of the wall behind them.
function joinery(parent) {
  const parts = new Map();
  function add(mat, source, x, y, z, sx=1, sy=1, sz=1, horizontally=false) {
    const geo = source.index ? source.toNonIndexed() : source.clone();
    geo.scale(sx,sy,sz).translate(x,y,z);
    if (mat.map) {
      const {position,normal,uv} = geo.attributes;
      for (let i=0; i<position.count; i++) {
        const a=position.getX(i), b=position.getY(i), c=position.getZ(i);
        const side=Math.abs(normal.getX(i))>.7, top=Math.abs(normal.getY(i))>.7;
        const u=side ? c : a, v=top ? c : b;
        uv.setXY(i,horizontally ? v : u,horizontally ? u : v);
      }
    }
    if (!parts.has(mat)) parts.set(mat,[]);
    parts.get(mat).push(geo);
  }
  function rail(mat,left,right,y,z,section,facesPositiveZ=false) {
    // The profile is drawn in (projection toward corridor, height), then
    // swept along the whole bay. The lip and cove have actual undercuts.
    const shape = new T.Shape(section.map(([p,h]) => new T.Vector2(p,h)));
    const geo = new T.ExtrudeGeometry(shape,{depth:right-left,bevelEnabled:false});
    geo.rotateY(facesPositiveZ ? -Math.PI/2 : Math.PI/2);
    add(mat,geo,facesPositiveZ ? right : left,y,z,1,1,1,true);
    geo.dispose();
  }
  return {
    box: (mat,x,y,z,w,h,d,horizontal=false) => add(mat,unit,x,y,z,w,h,d,horizontal),
    add, rail,
    flush() {
      for (const [mat,geometries] of parts) {
        const mesh=new T.Mesh(mergeGeometries(geometries),mat);
        mesh.name = parent.name+' surface detail';
        mesh.userData.collidable = false;
        parent.add(mesh);
        for (const geometry of geometries) geometry.dispose();
      }
    }
  };
}

const dadoCap = [[0,0],[.032,0],[.032,.012],[.048,.02],[.054,.034],[.054,.048],[0,.048]];
const cornice = [[0,0],[.018,0],[.022,.018],[.046,.026],[.068,.05],[.081,.078],
  [.105,.088],[.105,.105],[.126,.105],[.126,.124],[0,.124]];
const coveLip = [[0,0],[.08,0],[.13,.028],[.14,.068],[.14,.10],[.128,.10],[.12,.055],[0,.055]];
const opalShade = new T.LatheGeometry(
  [[.012,-.186],[.058,-.165],[.080,-.12],[.087,-.04],[.080,.12],[.057,.168],[.012,.184]]
    .map(([r,h])=>new T.Vector2(r,h)),24);
const collar = new T.CylinderGeometry(.059,.066,.035,24);

function sconce(detail,x,z) {
  detail.box(satin,x,2.22,z-.014,.12,.37,.028);
  detail.box(satin,x,2.09,z-.076,.048,.05,.14);
  detail.add(diffuser,opalShade,x,2.26,z-.14);
  for (const y of [2.085,2.435]) detail.add(satin,collar,x,y,z-.14);
}

// A woven lozenge and narrow selvage. Tile in metres across the long axis
// so the ballroom and residential runners have the same thread density.
function runner(hall, width, z, ballroom) {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  const ground = ballroom ? [96, 59, 54] : [60, 83, 79];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = Math.min(y, size - 1 - y);
      const diamond = Math.abs(x % 32 - 16) + Math.abs(y % 32 - 16);
      const border = edge === 4 || edge === 9 || edge === 10;
      const thread = ((x + y) % 3 - 1) * 4;
      const color = border ? [178, 154, 111] : ground;
      const i = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) pixels[i+c] = color[c] + thread + (diamond === 16 ? 18 : 0);
      pixels[i+3] = 255;
    }
  }
  const map = new T.DataTexture(pixels, size, size);
  map.wrapS = T.RepeatWrapping;
  map.repeat.x = width / 1.6;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const rug = new T.Mesh(new T.PlaneGeometry(width, 1.6),
    new T.MeshStandardMaterial({map, roughness: .98}));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, .009, z);
  rug.name = 'Corridor woven runner';
  rug.userData.collidable = false;
  hall.add(rug);
}

function landing(root, shell, floor) {
  const ballroom = floor === -8;
  const half = ballroom ? 12 : 9;
  const front = ballroom ? 6 : 4;
  const room = ballroom ? 'Ballroom' : floor === 0 ? 'Apartment' : 'Penthouse';
  const hall = new T.Group();
  hall.name = 'Finished landing ' + floor;
  hall.position.y = floor;
  shell.add(hall);
  const detail = joinery(hall);

  // The original end walls only span z=6..9 (8..11 downstairs).
  for (const sign of [-1, 1]) {
    const end = root.getObjectByName(room + ' corridor ' + (sign < 0 ? 'left' : 'right') + ' wall');
    if (end) end.material = plaster;
    block(hall, 'End wall infill', plaster, sign*half, 1.9, front+1, .12, 3.8, 2);
    // Upstairs the guest room already supplies the east return from z=8.9.
    if (ballroom || sign < 0) {
      block(hall, 'End wall return', plaster, sign*half, 1.9, front+6, .12, 3.8, 2);
    }
  }
  // The apartment and suite are respectively 10 and 16 m wide, opening
  // into an 18 m corridor. Close the shoulders beside those room shells.
  if (!ballroom) {
    const roomHalf = floor === 0 ? 5 : 8;
    for (const sign of [-1, 1]) {
      block(hall, 'Entrance wall return', plaster, sign*(half+roomHalf)/2,
        1.9, front, half-roomHalf, 3.8, .16);
    }
  }

  // Stop the left lining at the outer edge of the existing call wall.
  // Its plate faces -Z at 9.410. Door leaves slide behind this lining.
  function linedWall(left, right) {
    const width = right-left, x = (left+right)/2;
    block(hall, 'Lobby plaster', plaster, x, 1.9, 9.43, width, 3.8, .14);
    detail.box(oak,x,.61,9.341,width,1.22,.044);
    detail.rail(veneer,left,right,1.195,9.318,dadoCap);
    detail.rail(satin,left,right,.045,9.317,[[0,0],[.03,0],[.03,.092],[.018,.11],[0,.11]]);
    detail.rail(plaster,left,right,3.615,9.357,cornice);
    detail.rail(satin,left,right,3.33,9.354,coveLip);
    detail.box(diffuser,x,3.394,9.277,width-.035,.014,.054);
    const bays = Math.ceil(width/1.3), pitch = width/bays;
    for (let i=0; i<bays; i++) {
      const cx = left+(i+.5)*pitch;
      detail.box(veneer,cx,.658,9.312,pitch-.018,1.056,.018);
      if (i%3===1) sconce(detail,cx,9.36);
    }
  }
  linedWall(-half, -2.38);
  if (ballroom) linedWall(1.5, half);
  else block(hall, 'Guest bay return', stone, 1.58, 1.9, 9.13, .16, 3.8, .64);
  const oldTrim = root.getObjectByName(room + ' corridor base trim shaft edge 0');
  if (!ballroom && oldTrim) oldTrim.position.z = 9.52;

  block(hall, 'Lift portal head', stone, -.44, 3.65, 9.40, 3.88, .30, .18);
  for (const sign of [-1, 1]) {
    block(hall, 'Lift frame reveal', bronze, sign*1.455, 1.75, 9.40, .09, 3.5, .12);
  }
  block(hall, 'Lift frame soffit', bronze, 0, 3.51, 9.40, 3, .035, .14);
  // Room-facing side of the gallery. Stop each run outside the original
  // entry jambs; the wider suite reveal leaves space around its doorbell.
  const opening = ballroom ? [6.52,9.48] : floor === 0 ? [.32,3.28] : [-1.68,2.08];
  for (const [left,right] of [[-half+.06,opening[0]],[opening[1],half-.06]]) {
    const width = right-left;
    detail.box(oak,(left+right)/2,.435,front+.088,width,.87,.019);
    const count = Math.ceil(width/1.16);
    for (let i=0;i<count;i++) {
      detail.box(veneer,left+(i+.5)*width/count,.47,front+.104,width/count-.016,.74,.018);
    }
    detail.rail(veneer,left,right,.852,front+.098,dadoCap,true);
    detail.rail(plaster,left,right,3.615,front+.080,cornice,true);
  }
  // Shallow transverse ceiling ribs divide the long gallery into bays.
  // Leave the lift pocket and the original luminaires outside their depth.
  const back = ballroom ? 9.20 : 8.77;
  for (let x=-half+1.48; x<half-.2; x+=2.96) {
    detail.box(plaster,x,3.692,(front+back)/2,.16,.10,back-front);
    detail.box(satin,x,3.638,(front+back)/2,.055,.011,back-front);
  }
  if (!ballroom) {
    // The guest facade stands at z=8.81. Run trim on each side of its
    // jambs only, keeping the number plate and entire pivot sweep clear.
    for (const [left,right] of [[1.74,4.53],[6.17,8.94]]) {
      detail.rail(veneer,left,right,1.06,8.808,dadoCap);
      detail.rail(plaster,left,right,3.615,8.808,cornice);
      sconce(detail,(left+right)/2,8.81);
    }
  }
  detail.flush();
  runner(hall, 2*half-.42, ballroom ? 7.86 : 6.54, ballroom);
}

function finishCab(car) {
  const cabin = new T.Group();
  cabin.name = 'Cab fitted lining';
  car.add(cabin);
  const detail = joinery(cabin);
  // The side wall faces are at ±1.35 and the rear face is at 12.28.
  // The tall central metal bay on the right backs the original control
  // plate at x=1.33. Buttons project further into the car, to x=1.27.
  for (const side of [-1,1]) {
    for (const [lo,hi,mat] of [[9.65,10.49,veneer],[10.50,11.00,satin],[11.01,12.27,veneer]]) {
      detail.box(mat,side*1.345,1.76,(lo+hi)/2,.012,3.10,hi-lo);
    }
    detail.box(satin,side*1.34,.125,10.96,.018,.19,2.61);
  }
  for (let i=0; i<5; i++) {
    detail.box(veneer,(i-2)*.537,1.75,12.273,.525,3.10,.02);
  }
  detail.rail(satin,-1.34,1.34,.025,12.264,[[0,0],[.016,0],[.016,.17],[0,.19]]);
  detail.rail(veneer,-1.34,1.34,3.225,12.265,coveLip);
  detail.box(diffuser,0,3.290,12.185,2.62,.015,.052);
  // Flush bronze lattice over the original opal ceiling panel.
  for (const x of [-.88,-.44,0,.44,.88]) detail.box(satin,x,3.331,11,.018,.017,1.65);
  for (const z of [10.18,11.82]) detail.box(satin,0,3.33,z,1.78,.018,.024);
  detail.flush();
}

// Call after repairBuilding and installControls, before the final refreshBounds.
export function finishCorridors(root, car) {
  if (root.getObjectByName('Hotel corridor envelope')) return;
  const shell = new T.Group();
  shell.name = 'Hotel corridor envelope';
  root.add(shell);
  for (const floor of [-8, 0, 8]) landing(root, shell, floor);

  // Opaque outer skin beyond the largest slab, guest rear wall (13.68)
  // and existing window assemblies. It also encloses the inter-floor voids.
  for (const sign of [-1, 1]) {
    block(shell, 'Masonry flank', stone, sign*12.28, 2, 3.65, .24, 22, 20.8);
  }
  for (const z of [-6.75, 14.05]) {
    block(shell, 'Masonry facade', stone, 0, 2, z, 24.8, 22, .24);
  }
  for (const y of [-9, 13]) {
    block(shell, 'Envelope slab', stone, 0, y, 3.65, 24.8, .24, 21.04);
  }

  // The floor cuts start at z=9.4. Keep the inter-storey shaft face in
  // front of the car floor's swept volume and above each 3.5 m doorway.
  for (const floor of [-8, 0, 8]) {
    const top = floor === 8 ? 12.12 : floor+8;
    block(shell, 'Shaft front spandrel', shaft, 0, (floor+3.5+top)/2,
      9.32, 3.32, top-floor-3.5, .12);
  }
  for (const y of [-8.50, 12.08]) {
    block(shell, 'Shaft end slab', shaft, 0, y, 11, 3.32, .12, 3.4);
  }
  block(car, 'Cab ceiling lining', deepGreen, 0, 3.42, 11, 2.78, .08, 2.72);
  block(car, 'Cab opal ceiling light', diffuser, 0, 3.36, 11, 1.76, .045, 1.64);
  finishCab(car);
}
