import * as T from '../../vendor/three/three.module.js';

const tau = 2 * Math.PI;
const finishName = 'Furnishing details';
const standard = (color, roughness, metalness = 0) =>
  new T.MeshStandardMaterial({color, roughness, metalness});
const linen = standard(0xdad0af, .96);
const leather = standard(0x573e32, .71);
const brass = standard(0xa78b57, .36, .58);
const walnut = standard(0x634633, .52);
const porcelain = standard(0xf2e9d6, .27);
const embroidery = standard(0x9a8055,.83);
const bottleGlass = standard(0x3f5338, .18);
const unitBox = new T.BoxGeometry();
const noHit = () => {};

// All dressing is attached to the original mesh. Solids and picking still use
// its original triangles, including after a dish is picked up or a prop moves.
function part(frame, name, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(x,y,z);
  mesh.raycast = noHit;
  mesh.userData.collidable = false;
  mesh.receiveShadow = true;
  frame.add(mesh);
  return mesh;
}

function board(frame, name, material, x, y, z, w, h, d) {
  const mesh = part(frame, name, unitBox, material, x,y,z);
  mesh.scale.set(w,h,d);
  return mesh;
}

function lathe(profile, segments = 40) {
  return new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), segments);
}

function cord(frame, name, material, points, radius, closed = false) {
  const curve = new T.CatmullRomCurve3(points, closed);
  return part(frame, name, new T.TubeGeometry(curve, Math.max(24,points.length*2), radius, 6, closed), material);
}

// Rounded rectangular cross-sections for sewn cushions and welts. The
// exponent makes the corners fuller than an ellipse without a square tip.
function outline(w,d) {
  const signed = x => Math.sign(x)*Math.abs(x)**.38;
  return Array.from({length:48}, (_, i) => {
    const a = tau*i/48;
    return new T.Vector3(w*.5*signed(Math.cos(a)),0,d*.5*signed(Math.sin(a)));
  });
}

function pillow(frame, material, w,h,d) {
  const rim = outline(w,d), points = [], uvs = [], faces = [];
  // A pinched seam with a fuller crown on each side.
  for (const [scale,y] of [[.01,-.50],[.70,-.42],[.94,-.22],[1,0],[.97,.15],[.88,.33],[.65,.45],[.01,.50]]) {
    for (const p of rim) {
      points.push(p.x*scale,y*h,p.z*scale);
      uvs.push(.5+p.x*scale/w,.5+p.z*scale/d);
    }
  }
  for (let row=0; row<7; row++) for (let i=0; i<rim.length; i++) {
    const a=row*rim.length+i, b=row*rim.length+(i+1)%rim.length;
    faces.push(a,a+rim.length,b,b,a+rim.length,b+rim.length);
  }
  // Close both nearly flat centres.
  for (let i=1;i<rim.length-1;i++) {
    const top=7*rim.length;
    faces.push(0,i,i+1,top,top+i+1,top+i);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  part(frame,'Tailored cushion shell',geometry,material);
  cord(frame,'Cushion welt',material,rim,Math.min(.005,h*.025),true);
}

// A small repeat of alternating warp and weft yarns. Mipmaps let the
// upholstery read as plain cloth from across the apartment.
function sofaFabric(color) {
  const pixels=new Uint8Array(32*32*4);
  for(let y=0;y<32;y++) for(let x=0;x<32;x++){
    const warp=((x>>2)+(y>>2))%2===0;
    const rib=Math.sin(tau*((warp?x:y)+.5)/4);
    const shade=Math.round(231+15*rib+4*Math.cos(tau*(x+3*y)/32));
    pixels.set([shade,shade,shade,255],4*(32*y+x));
  }
  const weave=new T.DataTexture(pixels,32,32);
  weave.wrapS=weave.wrapT=T.RepeatWrapping;
  weave.generateMipmaps=true;
  weave.minFilter=T.LinearMipmapLinearFilter;
  weave.magFilter=T.LinearFilter;
  weave.needsUpdate=true;
  const fabric=standard(color,.96);
  fabric.map=weave;
  fabric.bumpMap=weave;
  fabric.bumpScale=.00065;
  return fabric;
}

const sofaCloth=sofaFabric(0xa89e8c);
const cushionCloth=sofaFabric(0xc3b6a0);
const accentCloth=sofaFabric(0x9c8970);

// Project a gridded cube onto a superellipsoid. Each component has a broad
// crown and rounded boxing on all six sides, including the corridor-facing
// backs. The original GLB node supplies its transform and collision identity.
function upholsteredStock(node, style) {
  const original=node.geometry;
  if(!original.boundingBox)original.computeBoundingBox();
  const size=original.boundingBox.getSize(new T.Vector3());
  const center=original.boundingBox.getCenter(new T.Vector3());
  const metres=size.clone().multiply(node.scale);
  const upright=style==='back' || style==='pillow';
  const geometry=new T.BoxGeometry(2,2,2,12,12,12);
  geometry.clearGroups();
  const pos=geometry.attributes.position, uv=geometry.attributes.uv;
  const smooth=new Map();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
    const key=[x,y,z].join(',');
    if(!smooth.has(key))smooth.set(key,[]);
    smooth.get(key).push(i);
    const p=style==='pillow'?3.3:5;
    const q=style==='arm'?2.8:style==='base'?5:3.2;
    const breadth=upright?y:z, depth=upright?z:y;
    const edge=(Math.abs(x)**p+Math.abs(breadth)**p)**(1/p);
    const norm=(edge**q+Math.abs(depth)**q)**(1/q);
    let px=x/norm, py=y/norm, pz=z/norm;
    if(style==='seat' && py>0){
      // The registered seat is 12 cm forward of centre. Keep a level
      // weight-bearing patch there, then roll away towards the nose.
      const crown=1-T.MathUtils.smoothstep(edge/norm,.38,.82);
      py+=(1-py)*crown;
    }
    if(style==='arm') {
      px*=.92+.08*py;
      py-=.075*(1-py*py)*Math.max(0,-pz);
    }
    if(style==='back')pz=.86*pz+.14*py;
    pos.setXYZ(i,px,py,pz);
    // Planar fabric cuts per face, in metres. The joins run around the
    // shoulders like sewn panels, without raised cords.
    if(Math.abs(geometry.attributes.normal.getY(i))>.5)uv.setXY(i,px*metres.x*12,pz*metres.z*12);
    else if(Math.abs(geometry.attributes.normal.getX(i))>.5)uv.setXY(i,pz*metres.z*12,py*metres.y*12);
    else uv.setXY(i,px*metres.x*12,py*metres.y*12);
  }
  // Restore the precise original extents after shaping the lean and taper.
  geometry.computeBoundingBox();
  const box=geometry.boundingBox;
  const mid=box.getCenter(new T.Vector3()), span=box.getSize(new T.Vector3());
  geometry.translate(-mid.x,-mid.y,-mid.z);
  geometry.scale(size.x/span.x,size.y/span.y,size.z/span.z);
  geometry.translate(center.x,center.y,center.z);
  geometry.computeVertexNormals();
  // UV islands need duplicated vertices, but share the normal across joins.
  const normals=geometry.attributes.normal, sum=new T.Vector3(), v=new T.Vector3();
  for(const indices of smooth.values()){
    if(indices.length<2)continue;
    sum.set(0,0,0);
    for(const i of indices)sum.add(v.fromBufferAttribute(normals,i));
    sum.normalize();
    for(const i of indices)normals.setXYZ(i,sum.x,sum.y,sum.z);
  }
  node.geometry=geometry;
  node.material=style==='pillow'?accentCloth:style==='seat'?cushionCloth:sofaCloth;
}

function bedPillow(frame,node,size) {
  // Only the generated guest-room pillow is a bare box. Retain its mesh as
  // the physical proxy and use its linen material on the sewn shell.
  pillow(frame,node.material,size.x,size.y,size.z);
  const proxy = node.material.clone();
  proxy.visible = false;
  node.material = proxy;
}

function quilt(frame,node,{x:w,y:h,z:d}) {
  const nx=48, nz=40, positions=[], colors=[], indices=[];
  const base=node.material.color;
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++) {
    const u=i/nx, v=j/nz;
    // Outside the mattress edge the cover rolls over and hangs down.
    const overhang=Math.max(0,(Math.abs(u-.5)-.45)/.05);
    const side=Math.sign(u-.5);
    const x=side*(Math.min(.45,Math.abs(u-.5))*w/.9+.020*Math.sin(overhang*Math.PI/2));
    const wave=Math.sin(Math.PI*u*8)**2 * Math.sin(Math.PI*v*6)**2;
    const hem=v<.11 && (Math.abs(v-.05)<.012 || Math.abs(v-.10)<.012);
    positions.push(x,h*.5+.006+.017*wave-.096*overhang**2,(v-.5)*d);
    const light=(hem?1.42:1)+.11*wave;
    colors.push(base.r*light,base.g*light,base.b*light);
    if(i&&j){
      const b=j*(nx+1)+i;
      indices.push(b-nx-2,b-1,b,b-nx-2,b,b-nx-1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  part(frame,'Channel quilt with woven hem',geometry,new T.MeshStandardMaterial({
    vertexColors:true,roughness:.98,side:T.DoubleSide
  }));
}

function headboard(frame,node,{x:w,y:h,z:d}) {
  // The bed faces -Z. Raised edge rails frame three upholstered pads above
  // the pillows, with a little exposed timber between adjacent panels.
  for(const side of [-1,1]) {
    board(frame,'Headboard edge rail',walnut,side*w*.47,h*.20,-d*.5,.036,h*.52,.021);
  }
  for(const column of [-1,0,1]) {
    const panel=new T.Group();
    panel.position.set(column*w*.30,h*.20,-d*.5);
    panel.rotation.x=-Math.PI/2;
    frame.add(panel);
    pillow(panel,linen,w*.289,.072,h*.48);
  }
}

function writingDesk(frame,node,{x:w,y:h,z:d}) {
  const y=-h/2-.08;
  board(frame,'Desk drawer apron',walnut,0,y,0,w*.85,.16,d*.80);
  board(frame,'Inset drawer face',node.material,0,y,-d*.405,w*.65,.125,.025);
  cord(frame,'Drawer bail',brass,[
    [-.081,y+.015,-d*.43],[-.074,y-.013,-d*.46],[0,y-.023,-d*.47],
    [.074,y-.013,-d*.46],[.081,y+.015,-d*.43]
  ].map(p=>new T.Vector3(...p)),.008);
}

function shade(frame,node,{y:h}) {
  const {radiusTop:top,radiusBottom:bottom}=node.geometry.parameters;
  const folds=new T.CylinderGeometry(top,bottom,h,96,1,true);
  const pos=folds.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const r=Math.hypot(pos.getX(i),pos.getZ(i));
    const factor=1+(i%97%2===0?.003:.011)/r;
    pos.setXYZ(i,pos.getX(i)*factor,pos.getY(i),pos.getZ(i)*factor);
  }
  folds.computeVertexNormals();
  part(frame,'Pleated shade silk',folds,node.material);
  for(const [r,y] of [[top,h/2-.005],[bottom,.005-h/2]]) {
    const band=part(frame,'Shade binding',new T.TorusGeometry(r+.008,.006,8,64),linen,0,y);
    band.rotation.x=Math.PI/2;
  }
}

function bottle(frame,node,{x:w,y:h}) {
  const r=w/2;
  part(frame,'Rolled glass lip',lathe([[r*.98,h*.23],[r*1.12,h*.29],
    [r*1.14,h*.44],[r*1.05,h*.49],[r*.83,h*.49],[r*.82,h*.38]]),bottleGlass);
  part(frame,'Bottle cork',lathe([[r*.78,h*.48],[r*.82,h*.51],
    [r*.80,h*.59],[0,h*.59]]),walnut);
}

function briefcase(frame,node,{x:w,y:h,z:d}) {
  for(const sign of [-1,1]) {
    const strap=board(frame,'Case leather strap',leather,sign*w*.30,h/2+.002,0,.038,.006,d-.012);
    board(frame,'Folded strap end',leather,strap.position.x,.026,-d/2-.002,.038,h*.58,.006);
  }
  const path=outline(w-.008,d-.006);
  for(const p of path)p.y=h*.14;
  cord(frame,'Case leather piping',leather,path,.007,true);
  cord(frame,'Rolled carrying handle',leather,[[-.104,0,-d/2],[-.102,.01,-d/2-.031],
    [-.077,.016,-d/2-.060],[.077,.016,-d/2-.060],[.102,.01,-d/2-.031],
    [.104,0,-d/2]].map(p=>new T.Vector3(...p)),.012);
  for(const x of [-.104,.104]) board(frame,'Handle mounting plate',brass,x,0,-d/2-.003,.044,.038,.008);
}

function podium(frame,node,{x:w,y:h,z:d}) {
  // The sloping copy rest sits on the solid lectern. Keep the bottom plinth
  // and audience-facing moulding close to the existing walnut carcass.
  const rest=board(frame,'Lectern copy rest',node.material,0,h/2+.043,0,w+.055,.037,d+.04);
  rest.rotation.x=-.12;
  board(frame,'Lectern book stop',walnut,0,h/2+.048,-d*.47,w-.025,.035,.021);
  for(const sign of [-1,1]) {
    board(frame,'Lectern panel stile',walnut,sign*w*.42,0,d*.50,.024,h*.79,.021);
    board(frame,'Lectern panel rail',walnut,0,sign*h*.385,d*.50,w*.84,.025,.021);
  }
}

// import-ballroom's runner has nine warp vertices per row. Interpolate inside
// its outermost panels so the stripes follow both hanging ends and every fold.
function runnerBorder(frame,node) {
  const source=node.geometry.attributes.position, columns=9;
  if(source.count!==6*columns)return;
  const vertices=[], faces=[];
  const point=(row,col)=>new T.Vector3().fromBufferAttribute(source,row*columns+col);
  for(const [outer,inner] of [[0,1],[8,7]]) {
    for(const [start,end] of [[.13,.19],[.26,.39]]) {
      const first=vertices.length/3;
      for(let row=0;row<6;row++){
        const delta=point(Math.min(5,row+1),outer).sub(point(Math.max(0,row-1),outer));
        const outward=new T.Vector3(0,delta.z,-delta.y).normalize().multiplyScalar(.0007);
        for(const t of [start,end]){
          const p=point(row,outer).lerp(point(row,inner),t).add(outward)
            .sub(frame.position).multiply(node.scale);
          vertices.push(p.x,p.y,p.z);
        }
        if(row){
          const a=first+(row-1)*2;
          if(outer===0)faces.push(a,a+2,a+1,a+1,a+2,a+3);
          else faces.push(a,a+1,a+2,a+1,a+3,a+2);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  part(frame,'Twin woven runner borders',geometry,embroidery);
}

const dishRims=new Map();
function dish(frame,node,{x:w,z:h}) {
  // In both exports local -Z is up. The low rim leaves the serving well
  // free and stays within the footprint of the original porcelain cylinder.
  const radius=w/2, key=radius+'/'+h;
  if(!dishRims.has(key)){
    const rim=lathe([[radius*.74,h/2+.0003],[radius*.85,h/2+.002],
      [radius*.94,h/2+.006],[radius*.98,h/2+.0065],[radius,h/2+.003],
      [radius,h/2]],48);
    // Profile runs from the well outwards. Flip the faces to light the top.
    const ix=rim.index.array;
    for(let i=0;i<ix.length;i+=3) [ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];
    rim.computeVertexNormals();
    rim.rotateX(-Math.PI/2);
    dishRims.set(key,rim);
  }
  part(frame,'Glazed plate rim',dishRims.get(key),porcelain);
}

function suiteBolster(frame,node) {
  // import-suite samples seat one at (-5,-10.2) in the baked mesh. Probe the
  // same cushion farther back to settle the roll against the sofa back.
  node.updateWorldMatrix(true,false);
  const origin=node.localToWorld(new T.Vector3(-5,node.geometry.boundingBox.max.y+1,-10.55));
  const down=new T.Vector3(0,-1,0).transformDirection(node.matrixWorld);
  const hit=new T.Raycaster(origin,down).intersectObject(node,false)[0];
  if(!hit)return;
  frame.updateWorldMatrix(true,false);
  const foot=frame.worldToLocal(hit.point.clone());
  const roll=lathe([[0,-.34],[.073,-.34],[.111,-.32],[.119,-.30],[.113,-.286],
    [.118,-.27],[.124,-.18],[.124,.18],[.118,.27],[.113,.286],[.119,.30],
    [.111,.32],[.073,.34],[0,.34]]);
  const mesh=part(frame,'Wool bolster with bound ends',roll,linen,foot.x,foot.y+.116,foot.z);
  mesh.rotation.z=Math.PI/2;
}

function receiver(frame,node,{x:w,y:h,z:d}) {
  // Shallow inset perforations, batched as one mesh per earpiece.
  const grille=new T.InstancedMesh(new T.CircleGeometry(.0026,10),leather,13);
  const pose=new T.Object3D();
  pose.rotation.x=-Math.PI/2;
  for(let i=0;i<13;i++) {
    const radius=i===0?0:i<5?.11:.21;
    const angle=i<5?i*Math.PI/2:i*Math.PI/4;
    pose.position.set(w*radius*Math.cos(angle),h/2+.0005,d*radius*Math.sin(angle));
    pose.updateMatrix();
    grille.setMatrixAt(i,pose.matrix);
  }
  grille.name='Receiver perforations';
  grille.raycast=noHit;
  grille.userData.collidable=false;
  frame.add(grille);
}

const crystal = new T.MeshPhysicalMaterial({color:0xf8fbf8,roughness:.075,
  transmission:.94,thickness:.003,ior:1.5,clearcoat:.58,clearcoatRoughness:.10});
const opaline = standard(0xfff4dd,.31);
const enamel = standard(0xd5d6ca,.32,.14);

// The tableware and pendant cylinders are GLB exports with local -Z up.
// Lathe a closed cross-section from underside to outside, around the lip,
// and back down the inside. Optional flutes fade at the polished edges.
function spun(profile,segments,fluteCount=0) {
  const geometry=lathe(profile,segments);
  if(fluteCount){
    const pos=geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const r=Math.hypot(pos.getX(i),pos.getZ(i)), y=pos.getY(i);
      if(!r)continue;
      const a=Math.atan2(pos.getX(i),pos.getZ(i));
      const fade=Math.sin(Math.PI*T.MathUtils.clamp((y+.10)/.20,0,1))**2;
      const factor=1-.031*fade*(1-Math.cos(a*fluteCount));
      pos.setXYZ(i,pos.getX(i)*factor,y,pos.getZ(i)*factor);
    }
    geometry.computeVertexNormals();
    // LatheGeometry splits the UV seam at angle zero.
    const normals=geometry.attributes.normal, n=profile.length;
    for(let i=0;i<n;i++){
      const v=new T.Vector3().fromBufferAttribute(normals,i)
        .add(new T.Vector3().fromBufferAttribute(normals,i+segments*n)).normalize();
      normals.setXYZ(i,v.x,v.y,v.z);normals.setXYZ(i+segments*n,v.x,v.y,v.z);
    }
  }
  return geometry;
}

const tumbler = spun([[0,-.1],[.038,-.1],[.041,-.098],[.043,-.092],[.045,-.067],
  [.051,.015],[.054,.073],[.055,.096],[.0548,.099],[.0538,.100],[.0526,.099],
  [.0523,.096],[.0515,.074],[.049,.015],[.042,-.066],[.040,-.087],
  [.038,-.089],[0,-.089]],96,16).rotateX(-Math.PI/2);
const tulipShade = spun([[.029,.101],[.043,.079],[.061,.067],[.086,.052],
  [.122,.027],[.155,-.003],[.175,-.032],[.175,-.052],[.158,-.084],[.141,-.103],
  [.138,-.107],[.141,-.11],[.146,-.109],[.151,-.102],[.165,-.087],
  [.179,-.059],[.18,-.04],[.177,-.024],[.164,-.002],[.142,.019],
  [.109,.044],[.080,.063],[.053,.079],[.038,.094],[.031,.11],[.026,.11],
  [.025,.105],[.029,.101]],72,12).rotateX(-Math.PI/2);
// The lens seats inside the open mouth; its visible lower face is softly domed.
const diffuser = spun([[0,-.78],[.68,-.72],[1.25,-.59],[1.66,-.35],[1.88,-.01],
  [1.95,.30],[2.10,.47],[2.10,.52],[1.94,.55],[0,.55]],64);
const pendantStem = spun([[0,-.8],[.025,-.8],[.025,-.783],[.018,-.779],
  [.018,-.758],[.007,-.750],[.007,.767],[.018,.776],[.024,.783],
  [.025,.8],[0,.8]],32).rotateX(-Math.PI/2);

function reshape(node) {
  if(node.userData.furnishingReshaped)return;
  const name=node.name;
  if(/^(Back piping|Seat piping|Seat centre seam) [1-3]$|^Arm seam [LR]$/.test(name)){
    node.visible=false;
    node.userData.collidable=false;
  } else if(/^Suite glass /.test(name)) {
    node.geometry=tumbler;node.material=crystal;
  } else if(/^Suite pendant shade /.test(name)) {
    node.geometry=tulipShade;node.material=enamel;
  } else if(/^Suite pendant bulb /.test(name)) {
    node.geometry=diffuser;node.material=opaline;
  } else if(/^Suite pendant cord /.test(name)) {
    node.geometry=pendantStem;node.material=brass;
  } else {
    let style;
    if(/^Sofa arm(?: panel)? [LR]$/.test(name))style='arm';
    else if(/^Seat cushion [1-3]$/.test(name))style='seat';
    else if(/^Back cushion [1-3]$/.test(name))style='back';
    else if(/^Throw pillow [12]$/.test(name))style='pillow';
    else if(name==='Sofa base')style='base';
    else return;
    upholsteredStock(node,style);
  }
  node.userData.furnishingReshaped=true;
}

const exact = new Map([
  ['Guest headboard',headboard],['Guest pillow',bedPillow],['Guest folded quilt',quilt],['Guest writing desk',writingDesk],
  ['Guest linen shade',shade],['Bottle neck',bottle],['Guest briefcase',briefcase],
  ['Ivory linen runner',runnerBorder],['Ballroom podium',podium],['Penthouse sofa imported',suiteBolster],['Porcelain plate',dish],
  ['Phone handset end L',receiver],['Phone handset end R',receiver]
]);

export function refineFurnishings(root) {
  const jobs=[];
  root.traverse(node=>{
    if(!node.isMesh)return;
    reshape(node);
    if(node.children.some(c=>c.name===finishName))return;
    let draw=exact.get(node.name);
    if(/^(Suite place plate|Plate \d+) /.test(node.name))draw=dish;
    if(draw)jobs.push([node,draw]);
  });
  for(const [node,draw] of jobs) {
    // GLB stock uses nonuniform node scale, whereas generated room meshes
    // already use metres. Place the detail frame at the local bounds centre.
    const geometry=node.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const frame=new T.Group();
    frame.name=finishName;
    frame.userData.collidable=false;
    geometry.boundingBox.getCenter(frame.position);
    frame.scale.set(1/node.scale.x,1/node.scale.y,1/node.scale.z);
    node.add(frame);
    draw(frame,node,geometry.boundingBox.getSize(new T.Vector3()).multiply(node.scale));
  }
}
