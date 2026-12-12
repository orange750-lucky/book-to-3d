import * as T from '../../vendor/three/three.module.js';

// A shared soft contact shadow keeps furniture grounded under the diffuse ceiling lights.
export function finishInteriors(root) {
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(64,64,4,64,64,64);
 fade.addColorStop(0,'rgba(49,37,28,.48)');fade.addColorStop(.55,'rgba(49,37,28,.25)');fade.addColorStop(1,'rgba(49,37,28,0)');
 ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
 const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 const geometry=new T.PlaneGeometry(1,1);
 const add=(parent,x,y,z,w,d)=>{const shadow=new T.Mesh(geometry,mat);shadow.name='Contact shade';shadow.userData.collidable=false;shadow.rotation.x=-Math.PI/2;shadow.position.set(x,y,z);shadow.scale.set(w,d,1);parent.add(shadow)};
 for(const o of [...root.children]){
  const chair=o.userData.seat;
  if(chair&&!chair.fixed){const p=o.getWorldPosition(new T.Vector3());add(o,0,chair.floor+.035-p.y,0,1,1)}
  if(/^(Desk top|Sofa base|Banquet table [1-8]|Round side table top(?:\.001)?)$/.test(o.name)){
   const box=new T.Box3().setFromObject(o),p=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3());
   add(root,p.x,p.y<0?-7.96:.04,p.z,s.x*1.35,s.z*1.38);
  }
 }
 // Fine staggered oak grain follows the surface of the apartment's existing floor.
 const floor=root.children.find(o=>o.isMesh&&/^floor$/i.test(o.name));
 if(floor){
  // Close the apartment above the walls so a corridor observer sees the
  // ceiling in the room's light, including when the switch is off.
  const room=new T.Box3().setFromObject(floor);
  const ceiling=new T.Mesh(new T.BoxGeometry(room.max.x-room.min.x,.08,room.max.z-room.min.z),
   new T.MeshStandardMaterial({color:0xe8dfd0,roughness:.96}));
  ceiling.name='Apartment plaster ceiling';
  ceiling.position.set((room.min.x+room.max.x)/2,4.02,(room.min.z+room.max.z)/2);
  root.add(ceiling);
  const tile=document.createElement('canvas');tile.width=1024;tile.height=512;
  const c=tile.getContext('2d');let seed=812;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let row=0;row<8;row++)for(let col=-1;col<2;col++){
   const x=col*512+(row%2)*256,y=row*64,n=Math.floor(rand()*17);
   c.fillStyle='rgb('+(188+n)+','+(149+n)+','+(108+n)+')';c.fillRect(x,y,512,64);
   for(let k=0;k<70;k++){const yy=y+rand()*63;c.strokeStyle='rgba(74,44,23,.09)';c.beginPath();c.moveTo(x,yy);c.bezierCurveTo(x+150,yy+4,x+320,yy-4,x+512,yy);c.stroke()}
   c.strokeStyle='rgba(66,45,30,.25)';c.strokeRect(x+.5,y+.5,511,63);
  }
  const map=new T.CanvasTexture(tile);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(3,2);map.colorSpace=T.SRGBColorSpace;
  floor.material=floor.material.clone();floor.material.color.set(0xffffff);floor.material.map=map;floor.material.needsUpdate=true;
 }
}

// Each floor has its own short-range source. Upper floors therefore cannot shadow a lower room.
export function lightRooms(root, renderer) {
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 root.traverse(o=>{
  if(!o.isMesh)return;
  o.receiveShadow=true;
  if(/^(Desk |Sofa |Seat cushion |Back cushion |Book |Penthouse sofa|Desktop |Computer_Low|Banquet flowers|brass_goblet|seat_|table_Material|Cake|Phone |Ballroom chair)/i.test(o.name))o.castShadow=true;
 });
 const floorLamps=[];
 for(const [y,x,z,reach] of [[-8,-4,0,16],[0,-1,0,9],[8,-3,0,10]]){
  const lamp=new T.SpotLight(0xffefda,y===-8?110:y===0?95:68,reach,1.12,.72,2);
  lamp.name = `Room ceiling light ${y}`;
  if(y===0){
   lamp.position.set(2.1,3.4,-3.72);lamp.target.position.set(-.65,.25,1.8);
  }else{
   lamp.position.set(x-1,y+3.85,z-2.4);lamp.target.position.set(x+1,y,z+1.7);
  }
  lamp.castShadow=true;lamp.shadow.mapSize.set(1024,1024);lamp.shadow.camera.near=.15;lamp.shadow.bias=-.001;lamp.shadow.normalBias=.012;
  root.add(lamp,lamp.target);floorLamps.push({y,lamp});
 }
 // Floors are enclosed. Skip the expensive fixed furniture on other storeys;
 // portable plates, books, actors and the moving cab keep their own visibility.
 const furnishings=root.children.filter(o=>o.visible&&/^(Selected |Imported banquet tables|Banquet flowers |Ballroom architectural details|Penthouse (sofa imported|media console|coffee table|oak sideboard|imported window wall|lounge plant)|Ballroom chair |Suite chair )/.test(o.name)).map(object=>({
   object, floor:/^Ballroom|^Banquet|^Imported banquet|^Selected (C1|brass)/.test(object.name)?-8:8
 }));
 let lastTime=0,activeFloor=null;
 return function updateRoomLight(y,time){
  const floor=Math.round(y/8)*8;
  if(floor!==activeFloor){
   activeFloor=floor;
   for(const item of floorLamps)item.lamp.visible=item.y===floor;
   for(const item of furnishings)item.object.visible=item.floor===floor;
   renderer.shadowMap.needsUpdate=true;
  }
  if(time-lastTime>250){renderer.shadowMap.needsUpdate=true;lastTime=time;}
 };
}
