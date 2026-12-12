import * as T from '../../vendor/three/three.module.js';

const tau=2*Math.PI;

function walnut() {
  const w = 1024, h = 384, pixels = new Uint8Array(w*h*4);
  // Three matched boards. The slow cathedral figure and fine open pores
  // follow the length of each board with a different cut through the rings.
  let seed=137;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w, row=Math.floor(y/128), v=(y%128)/128, angle=tau*u;
    const drift=.075*Math.sin(angle+row*2)+.037*Math.sin(2*angle+v*3);
    const radius=Math.hypot((v-.27+drift)*1.7,.58+.38*Math.cos(angle+row));
    const figure=.5+.5*Math.cos(radius*48+row*6);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const pore=(seed/4294967296-.5)*4+(Math.sin(165*v+8*drift)>.92?-3:0);
    const variation=6*Math.cos(radius*9)-9*figure**5+pore+row*2;
    const edge=y%128===0?-9:0;
    pixels.set([132+variation+edge,89+.82*variation+edge,61+.68*variation+edge,255],4*(y*w+x));
  }
  const map = new T.DataTexture(pixels, w, h);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({map, bumpMap:map, bumpScale:.00045, roughness:.52});
}

// Successive rounded rectangular sections form the routed edge or the tapered post.
// Dimensions are metres. Separate cap vertices keep the writing surface perfectly flat.
function milledBoard(width, depth, sections, verticalGrain = false) {
  const positions = [], uv = [], indices = [], rings = [];
  for (const [y, inset, radius] of sections) {
    const ring = [];
    for (let corner = 0; corner < 4; corner++) {
      const cx = (corner === 0 || corner === 3 ? 1 : -1) * (width / 2 - inset - radius);
      const cz = (corner < 2 ? 1 : -1) * (depth / 2 - inset - radius);
      for (let j = 0; j <= 5; j++) {
        const a = (corner + j / 5) * Math.PI / 2;
        const x = cx + radius * Math.cos(a), z = cz + radius * Math.sin(a);
        ring.push([x, y, z]);
        positions.push(x, y, z);
        if (verticalGrain) uv.push(y, (x + z) * 1.6);
        else uv.push(x / width + z / (width + depth), y / depth);
      }
    }
    rings.push(ring);
  }
  const n = rings[0].length;
  for (let row = 1; row < rings.length; row++) {
    for (let i = 0; i < n; i++) {
      const a = (row - 1) * n + i, b = (row - 1) * n + (i + 1) % n;
      indices.push(a, a + n, b, b, a + n, b + n);
    }
  }
  for (const [ring, top] of [[rings[0], false], [rings.at(-1), true]]) {
    const center = positions.length / 3;
    positions.push(0, ring[0][1], 0);
    uv.push(.5, .5);
    for (const [x, y, z] of ring) {
      positions.push(x, y, z);
      uv.push(x / width + .5, z / depth + .5);
    }
    for (let i = 0; i < n; i++) {
      const a = center + 1 + i, b = center + 1 + (i + 1) % n;
      indices.push(center, top ? b : a, top ? a : b);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function canvasMap(w,h,paint) {
  const tile=document.createElement('canvas'); tile.width=w;tile.height=h;
  paint(tile.getContext('2d'),w,h);
  const map=new T.CanvasTexture(tile);
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  return map;
}

function finishLinen(root) {
  const joinery=root.getObjectByName('Apartment window joinery');
  if(!joinery)return;
  const cloth=canvasMap(384,768,(c,w,h)=>{
    c.fillStyle='#e2d7bc';c.fillRect(0,0,w,h);
    // Herringbone changes direction at each warp stripe. Both hem and
    // selvedges are part of the UV pattern, following the curtain morph.
    c.lineWidth=1;
    for(let x=0;x<w;x+=12)for(let y=-12;y<h;y+=4){
      c.strokeStyle=(y%8===0)?'#88796042':'#fff6df77';
      const step=(x%24===0)?5:-5;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+12,y+step);c.stroke();
    }
    for(const x of [6,11,w-12,w-7]){c.fillStyle='#aca084';c.fillRect(x,0,1.3,h);}
    for(const y of [16,22,h-53,h-47,h-25]){
      c.fillStyle='#ac9a76';c.fillRect(0,y,w,1.7);
      c.fillStyle='#faf3e3';for(let x=1;x<w;x+=6)c.fillRect(x,y+2,3,1.4);
    }
    c.fillStyle='#a294784f';c.fillRect(0,h-46,w,17);
  });
  for(const panel of joinery.children.filter(o=>o.name==='Apartment gathered drape')){
    panel.material=panel.material.clone();
    panel.material.map=cloth;panel.material.bumpMap=cloth;panel.material.bumpScale=.00075;
    panel.material.color.set(0xffffff);
  }
}

// The desktop installer adds the fitted import after the desk and windows.
// Attach the dressing at that point so every dimension comes from the final
// model. Decorative meshes are separate from the display and placement rays.
function finishPeripherals(root,computer,top) {
  const keyboard=computer.getObjectByName('Key_Board_Low'),mouse=computer.getObjectByName('Mouse_Low');
  const stand=computer.getObjectByName('Base_Low');
  if(!keyboard||!mouse||!stand)return;
  computer.updateWorldMatrix(true,true);
  const localBounds=o=>{
    const box=new T.Box3().setFromObject(o);
    return box.applyMatrix4(root.matrixWorld.clone().invert());
  };
  const desktop=localBounds(top), kb=localBounds(keyboard), ms=localBounds(mouse), base=localBounds(stand);
  const surface=desktop.max.y;
  const layer=new T.Group();layer.name='Desk peripheral detailing';layer.userData.collidable=false;
  root.add(layer);
  function decor(name,geo,mat) {
    const part=new T.Mesh(geo,mat);part.name=name;part.raycast=()=>{};
    part.receiveShadow=true;layer.add(part);return part;
  }
  const pad=kb.clone().union(ms);
  const x0=Math.max(desktop.min.x+.027,pad.min.x-.044),x1=Math.min(desktop.max.x-.027,pad.max.x+.058);
  const z0=Math.max(desktop.min.z+.018,pad.min.z-.035),z1=Math.min(desktop.max.z-.017,pad.max.z+.024);
  const width=x1-x0,depth=z1-z0;
  const leather=canvasMap(1024,256,(c,w,h)=>{
    c.fillStyle='#485753';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=3){
      const v=Math.sin(x*5.73+y*1.29)*.5+.5;
      c.fillStyle=v>.5?'#2839324a':'#bcb29233';c.fillRect(x+v,y,1.3,1);
    }
    c.strokeStyle='#ada383';c.lineWidth=1.3;c.setLineDash([3,3]);
    c.beginPath();c.roundRect(6,5,w-12,h-10,12);c.stroke();
  });
  const mat=decor('Sewn desk blotter',milledBoard(width,depth,[[0,.002,.013],[.0018,0,.014]]),
    new T.MeshStandardMaterial({map:leather,roughness:.87}));
  mat.position.set((x0+x1)/2,surface,(z0+z1)/2);
  const cable=new T.MeshStandardMaterial({color:0x393936,roughness:.74});
  // The imported kit shares a ground plane at the monitor stand. Rubber
  // skids fill the small measured clearance beneath each peripheral.
  const padTop=surface+.0018;
  for(const device of [kb,ms]){
    const gap=device.min.y-padTop;
    if(gap<=0)continue;
    const size=device.getSize(new T.Vector3()),centre=device.getCenter(new T.Vector3());
    const skid=decor('Peripheral rubber foot',milledBoard(size.x*.76,size.z*.74,
      [[0,.001,.009],[gap,0,.009]]),cable);
    skid.position.set(centre.x,padTop,centre.z);
  }
  const grommetX=base.max.x+.07,grommetZ=desktop.min.z+.069;
  const ring=decor('Cable port rim',new T.TorusGeometry(.030,.004,6,28),cable);
  ring.rotation.x=-Math.PI/2;ring.position.set(grommetX,surface+.003,grommetZ);
  const insert=decor('Cable port insert',new T.CircleGeometry(.029,28),cable);
  insert.rotation.x=-Math.PI/2;insert.position.set(grommetX,surface+.002,grommetZ);
  for(const [device,endX] of [[kb,kb.min.x+(kb.max.x-kb.min.x)*.68],[ms,(ms.min.x+ms.max.x)/2]]){
    const startZ=device.min.z+.004, exitZ=startZ-.048;
    const route=new T.CatmullRomCurve3([[endX,startZ],[endX,exitZ],
      [T.MathUtils.lerp(endX,grommetX,.36)+.035,(exitZ+grommetZ)/2],
      [grommetX+.025,grommetZ+.018],[grommetX,grommetZ]].map(([x,z])=>new T.Vector3(x,0,z)));
    const points=route.getSpacedPoints(48);
    for(const p of points){
      // The jacket rests on the blotter or wood; only the short connector
      // boot rises to the measured outlet on the rear of the device.
      const onPad=p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1;
      const rest=(onPad?padTop:surface)+.003;
      const boot=1-T.MathUtils.smoothstep(Math.hypot(p.x-endX,p.z-startZ),0,.047);
      p.y=T.MathUtils.lerp(rest,device.min.y+.009,boot);
    }
    decor('Peripheral cable',new T.TubeGeometry(new T.CatmullRomCurve3(points),64,.003,6,false),cable);
  }
}

function finishTelephone(root) {
  const plastic=new T.MeshStandardMaterial({color:0x3e4647,roughness:.51});
  const keypad=new T.MeshStandardMaterial({color:0xbfc3b8,roughness:.66});
  for(const node of root.children){
    if(/^Phone (?:base|cradle (?:left|right)|handset (?:end [LR]|grip)|top panel)$/.test(node.name)){
      const {x,y,z}=node.scale,r=Math.min(x,z)*.49,bevel=Math.min(y*.52,r*.48);
      node.geometry=milledBoard(2*x,2*z,[[-y,bevel,r],[-y+bevel*.32,bevel*.35,r],
        [-y+bevel,0,r],[y-bevel,0,r],[y-bevel*.3,bevel*.33,r],[y,bevel,r]]).scale(1/x,1/y,1/z);
      node.material=plastic;
    }else if(/^Phone keypad button/.test(node.name))node.material=keypad;
  }
}

export function refineDesk(root) {
  const top = root.getObjectByName('Desk top');
  if (!top || top.userData.artisanDesk) return;
  const legs = top.parent.children.filter(o => /^Desk leg(?:\.\d+)?$/.test(o.name));
  if (legs.length !== 4) return;

  // These five original GLB nodes are scaled unit cubes. Retain their transforms,
  // names and mesh identities for prop placement, floor shadows and collision setup.
  const wood = walnut();
  function replaceStock(mesh, sections, vertical = false) {
    const {x, y, z} = mesh.scale;
    const rows = sections.map(([height, inset, radius]) => [height * y, inset, radius]);
    mesh.geometry = milledBoard(2 * x, 2 * z, rows, vertical).scale(1 / x, 1 / y, 1 / z);
    mesh.material = wood;
    mesh.castShadow = mesh.receiveShadow = true;
  }
  replaceStock(top, [
    [-1, .028, .05], [-.80, .021, .055], [-.63, .021, .055], [-.54, .011, .061],
    [-.35, .004, .068], [-.20, 0, .07], [.72, 0, .07], [.93, .002, .069], [1, .006, .066]
  ]);
  for (const leg of legs) {
    replaceStock(leg, [[-1, .017, .005], [-.92, .015, .006], [.36, 0, .008], [1, 0, .008]], true);
  }

  const frame = new T.Group();
  frame.name = 'Writing desk joinery';
  frame.position.copy(top.position);
  top.parent.add(frame);
  const cube = new T.BoxGeometry();
  const brass = new T.MeshStandardMaterial({color: 0xc09b58, metalness: .47, roughness: .37});
  const endGrain = new T.MeshStandardMaterial({color: 0x5d3a27, roughness: .6});
  function part(name, geometry, material, x, y, z) {
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    frame.add(mesh);
    return mesh;
  }
  function board(name, x, y, z, w, h, d) {
    part(name, cube, wood, x, y, z).scale.set(w, h, d);
  }
  const xs = legs.map(o => o.position.x - top.position.x);
  const zs = legs.map(o => o.position.z - top.position.z);
  const left = Math.min(...xs), right = Math.max(...xs), front = Math.max(...zs), back = Math.min(...zs);
  const post = legs[0].scale.x, under = -top.scale.y, railY = under - .095;
  const span = right - left - 2 * post;
  board('Rear mortised apron', 0, railY, back, span, .19, .055);
  for (const x of [left, right]) {
    board('End apron', x, railY, (front + back) / 2, .055, .19, front - back - 2 * legs[0].scale.z);
  }
  board('Drawer bottom rail', 0, under - .20, front, span, .026, .075);
  const peg = new T.CylinderGeometry(.009, .009, .004, 12);
  for (const leg of legs) {
    const side = Math.sign(leg.position.z - top.position.z);
    for (const dy of [-.055, -.135]) {
      part('Drawbore pin', peg, endGrain, leg.position.x - top.position.x, under + dy,
        leg.position.z - top.position.z + side * leg.scale.z).rotation.x = Math.PI / 2;
    }
  }

  const drawerWidth = span / 3;
  const face = milledBoard(drawerWidth - .012, .067, [[-.089, .006, .008], [-.082, 0, .01],
    [.082, 0, .01], [.089, .006, .008]]);
  const pull = new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(-.061, 0, 0), new T.Vector3(-.056, -.014, .028),
    new T.Vector3(0, -.024, .039), new T.Vector3(.056, -.014, .028), new T.Vector3(.061, 0, 0)
  ]), 16, .006, 8, false);
  const rose = new T.CylinderGeometry(.018, .018, .005, 16);
  for (let i = 0; i < 3; i++) {
    const x = left + post + (i + .5) * drawerWidth;
    part('Inset drawer front', face, wood, x, railY, front);
    const z = front + .034;
    for (const dx of [-.061, .061]) {
      part('Brass backplate', rose, brass, x + dx, railY, z).rotation.x = Math.PI / 2;
    }
    part('Brass bail pull', pull, brass, x, railY, z);
  }
  finishTelephone(root);
  function onDesktop({child}) {
    if(child.name!=='Laptop screen'||!child.getObjectByName('Key_Board_Low'))return;
    root.removeEventListener('childadded',onDesktop);
    finishLinen(root);
    finishPeripherals(root,child,top);
  }
  root.addEventListener('childadded',onDesktop);
  const fitted=root.getObjectByName('Key_Board_Low');
  if(fitted)onDesktop({child:root.getObjectByName('Laptop screen')});
  top.userData.artisanDesk = true;
  root.updateWorldMatrix(true, true);
}
