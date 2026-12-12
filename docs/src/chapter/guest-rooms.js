import * as T from '../../vendor/three/three.module.js';

// The two rooms occupy the open bay to the right of the lift. Local +Z points
// into the room. Existing landing slabs extend 2.1 metres behind its facade.
const palette = new Map();
function material(color, metalness = 0) {
  const key = color + '/' + metalness;
  if (!palette.has(key)) palette.set(key, new T.MeshStandardMaterial({color, metalness, roughness: metalness ? .34 : .76}));
  return palette.get(key);
}
function box(parent, name, x, y, z, w, h, d, color, metallic = 0) {
  const mesh = new T.Mesh(new T.BoxGeometry(w,h,d), material(color,metallic));
  mesh.name = name;
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}
function round(parent, name, x,y,z, top,bottom,h,color) {
  const mesh = new T.Mesh(new T.CylinderGeometry(top,bottom,h,28),material(color));
  mesh.name=name; mesh.position.set(x,y,z); parent.add(mesh);
  return mesh;
}
function numberPlate(room,number) {
  const canvas=document.createElement('canvas');
  canvas.width=384; canvas.height=160;
  const c=canvas.getContext('2d');
  c.fillStyle='#233531'; c.fillRect(0,0,384,160);
  c.strokeStyle='#c9ad78'; c.lineWidth=3; c.strokeRect(6,6,372,148);
  c.fillStyle='#ecdfbc'; c.textAlign='center'; c.font='70px Georgia'; c.fillText(number,192,82);
  c.font='20px Georgia'; c.fillText('G U E S T   R O O M',192,125);
  const texture=new T.CanvasTexture(canvas); texture.colorSpace=T.SRGBColorSpace;
  const plaque=new T.Mesh(new T.PlaneGeometry(.66,.275),new T.MeshStandardMaterial({map:texture}));
  plaque.name='Guest room number '+number;
  plaque.rotation.y=Math.PI; plaque.position.set(1.18,1.68,-.115); room.add(plaque);
}
function buildRoom(root, floor, number) {
  const room=new T.Group();
  room.name='Guest room '+number;
  room.position.set(5.35,floor,8.9);root.add(room);
  const wall='#dfd4bc', timber='#68513e', brass='#bc9861', sage=floor?'#485a54':'#82715e';
  // Replace only the railing and trim inside this bay. The shaft cut made
  // separate right-hand segments, so the rest of each landing stays intact.
  const prefix=floor?'Penthouse':'Apartment';
  for(const name of [prefix+' corridor base trim shaft edge 1','Corridor outer rail '+floor.toFixed(1)+' shaft edge 1']){
    root.getObjectByName(name)?.removeFromParent();
  }
  const left=-3.69,right=3.65,half=.72,depth=4.7,height=3.8;
  const part=(name,x,y,z,w,h,d,color,metal=0)=>box(room,name,x,y,z,w,h,d,color,metal);
  for (const [a,b] of [[left,-half],[half,right]]) {
    part('Guest facade',(a+b)/2,height/2,0,b-a,height,.18,wall);
    part('Guest skirting',(a+b)/2,.10,-.095,b-a,.2,.055,timber);
  }
  part('Guest lintel',0,3.24,0,half*2,1.12,.18,wall);
  for(const x of [left,right])part('Guest side wall',x,height/2,depth/2,.14,height,depth,wall);
  part('Guest rear wall',(left+right)/2,height/2,depth,right-left,height,.16,sage);
  const extension=depth-2.1;
  part('Guest floor extension',0,-.08,2.1+extension/2,right-left,.16,extension,timber);
  part('Guest ceiling extension',0,3.8,2.1+extension/2,right-left,.12,extension,wall);
  for(const x of [-half,half])part('Guest door jamb',x,1.35,0,.095,2.7,.25,timber);
  part('Guest door casing',0,2.69,0,1.54,.10,.25,timber);
  const pivot=new T.Group();pivot.position.set(-.667,0,.012);room.add(pivot);
  const door=new T.Group();door.name='Guest door '+number;door.position.x=.661;pivot.add(door);
  box(door,'Guest oak leaf',0,1.325,0,1.322,2.64,.082,timber);
  for(const z of [-.053,.053]){
    for(const [y,h] of [[.59,.83],[1.85,1.28]]){
      box(door,'Raised moulding',0,y,z,1.11,h,.022,'#957957');
      box(door,'Recessed panel',0,y,z*1.22,1.035,h-.08,.018,'#725a43');
    }
    box(door,'Escutcheon',.48,1.17,z*1.55,.092,.24,.026,brass,.55);
    box(door,'Lever',.425,1.19,z*2.25,.20,.047,.052,brass,.55);
  }
  door.userData.interactionPoint=new T.Vector3(5.35,floor+1.35,8.72);
  numberPlate(room,number);
  // Put furniture to the sides so the host has an unobstructed path.
  part('Guest bed frame',-2.25,.27,3.22,1.93,.46,2.54,timber);
  part('Guest mattress',-2.25,.54,3.22,1.88,.27,2.48,'#ece5d8');
  part('Guest folded quilt',-2.25,.69,2.88,1.90,.11,1.71,sage);
  part('Guest pillow',-2.25,.74,4.03,1.34,.19,.48,'#fbf1db');
  part('Guest headboard',-2.25,.90,4.48,2.13,1.48,.13,timber);
  part('Guest writing desk',2.28,.94,3.52,1.88,.12,.82,timber);
  for(const x of [1.49,3.07])for(const z of [3.21,3.82])
    part('Guest desk leg',x,.44,z,.075,.88,.075,timber);
  round(room,'Guest lamp foot',2.85,1.025,3.60,.18,.20,.055,brass);
  round(room,'Guest lamp stem',2.85,1.25,3.60,.028,.028,.42,brass);
  round(room,'Guest linen shade',2.85,1.54,3.60,.18,.28,.37,'#ffe6ba');
  if(floor===0){
    for(const [x,z] of [[1.64,3.37],[1.94,3.60],[2.20,3.36]]){
      round(room,'Glass bottle',x,1.15,z,.082,.085,.30,'#485940');
      round(room,'Bottle shoulder',x,1.335,z,.032,.082,.07,'#485940');
      round(room,'Bottle neck',x,1.43,z,.032,.032,.12,'#59724b');
      round(room,'Paper bottle label',x,1.15,z,.087,.087,.12,'#dbcda7');
    }
  }else{
    part('Guest briefcase',2.02,1.085,3.5,.76,.16,.46,'#3c342f');
    for(const x of [1.79,2.25])part('Case clasp',x,1.09,3.262,.044,.067,.018,brass,.5);
  }
  let target=0;
  return {door,doorway:new T.Vector3(5.35,floor,8.9),open(open){target=open?-Math.PI*.48:0},
    update(dt,player){
      const before=pivot.rotation.y;
      const angle=before+Math.sign(target-before)*Math.min(dt*2.8,Math.abs(target-before));
      if(angle===before)return;
      pivot.rotation.y=angle;
      // Do not close onto the visitor standing in the doorway.
      if (target===0 && Math.abs(player.y-floor)<1) {
        const p=door.worldToLocal(player.clone());
        if(Math.abs(p.x)<.87&&Math.abs(p.z)<.25)pivot.rotation.y=before;
      }
    }};
}
export function installGuestRooms(root){
  return {drunk:buildRoom(root,0,'207'),ceo:buildRoom(root,8,'307')};
}
