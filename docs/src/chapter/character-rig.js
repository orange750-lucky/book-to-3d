import * as T from '../../vendor/three/three.module.js';

// Y-up, facing -Z. Limb origins are anatomical joints, not mesh centres.
export function articulatedPerson(id){
 const g=new T.Group();g.name=id;
 const fabric=new T.MeshStandardMaterial({color:0x26333e,roughness:.9});
 const trousers=new T.MeshStandardMaterial({color:0x363c42,roughness:.95});
 const skin=new T.MeshStandardMaterial({color:0xd4b591,roughness:.8});
 const dark=new T.MeshStandardMaterial({color:0x24211f,roughness:.85});
 const sole=new T.MeshStandardMaterial({color:0x55545a,roughness:.8});
 function mesh(parent,name,geometry,material,xyz){const m=new T.Mesh(geometry,material);m.name=name;m.position.set(...xyz);parent.add(m);return m}
 function joint(parent,name,xyz){const p=new T.Group();p.name=name;p.position.set(...xyz);parent.add(p);return p}
 function ellipsoid(parent,name,r,scale,mat,xyz){const m=mesh(parent,name,new T.SphereGeometry(r,24,16),mat,xyz);m.scale.set(...scale);return m}
 function segment(parent,name,length,r,mat){return mesh(parent,name,new T.CapsuleGeometry(r,length-2*r,8,16),mat,[0,-length/2,0])}
 const pelvis=joint(g,'pelvis',[0,1.06,0]);
 ellipsoid(pelvis,'hips',1,[.23,.16,.15],trousers,[0,0,0]);
 const chest=joint(pelvis,'spine',[0,.1,0]);
 const outline=[[.19,0],[.23,.07],[.235,.25],[.27,.43],[.24,.53],[.13,.59]];
 const torso=mesh(chest,'torso',new T.LatheGeometry(outline.map(([r,y])=>new T.Vector2(r,y)),32),fabric,[0,0,0]);torso.scale.z=.65;
 const neck=joint(chest,'neck',[0,.64,0]);segment(neck,'neck-skin',.12,.07,skin);
 const head=joint(neck,'head',[0,.17,0]);
 ellipsoid(head,'face',1,[.245,.29,.22],skin,[0,0,0]);
 const hair=mesh(head,'hair',new T.SphereGeometry(.25,32,20,0,Math.PI*2,0,Math.PI*.53),dark,[0,.065,0]);hair.scale.set(1.03,1,.93);
 for(const s of [-1,1]){ellipsoid(head,s<0?'left-ear':'right-ear',1,[.045,.07,.036],skin,[s*.24,-.01,0]);ellipsoid(head,s<0?'left-eye':'right-eye',1,[.026,.035,.012],dark,[s*.085,.025,-.208]);}
 ellipsoid(head,'nose',1,[.028,.035,.035],skin,[0,-.035,-.214]);
 ellipsoid(head,'mouth',.009,[5.1,1,1],dark,[0,-.105,-.198]);
 for(const [side,s]of [['left',-1],['right',1]]){
  const arm=joint(chest,side+'-arm',[s*.285,.49,0]);
  ellipsoid(arm,side+'-shoulder',1,[.098,.108,.098],fabric,[0,-.045,0]);
  segment(arm,side+'-upper-arm',.36,.085,fabric);
  const elbow=joint(arm,side+'-elbow',[0,-.36,0]);ellipsoid(elbow,side+'-elbow-cover',.079,[1,1,1],fabric,[0,0,0]);
  segment(elbow,side+'-forearm',.34,.07,fabric);
  const wrist=joint(elbow,side+'-wrist',[0,-.34,0]);
  mesh(wrist,side+'-cuff',new T.CylinderGeometry(.072,.067,.07,20),trousers,[0,.025,0]);
  ellipsoid(wrist,side+'-palm',1,[.064,.085,.04],skin,[0,-.065,0]);
  for(let f=0;f<4;f++)ellipsoid(wrist,side+'-finger-'+f,1,[.013,.045-f*.003,.018],skin,[(f-1.5)*.027,-.139,0]);
  ellipsoid(wrist,side+'-thumb',1,[.023,.05,.023],skin,[-s*.061,-.065,-.012]);
  joint(wrist,side+'-grip',[0,-.085,-.04]);
  const hip=joint(pelvis,side+'-leg',[s*.135,0,0]);segment(hip,side+'-thigh',.49,.112,trousers);
  const knee=joint(hip,side+'-knee',[0,-.49,0]);ellipsoid(knee,side+'-kneecap',.10,[1,1,1],trousers,[0,0,-.01]);segment(knee,side+'-shin',.47,.089,trousers);
  const ankle=joint(knee,side+'-ankle',[0,-.47,0]);ellipsoid(ankle,side+'-shoe',1,[.115,.09,.20],dark,[0,-.01,-.06]);
  ellipsoid(ankle,side+'-sole',1,[.117,.027,.20],sole,[0,-.069,-.06]);
 }
 const joints={};g.traverse(o=>{if(o.isGroup&&o!==g)joints[o.name]=o});
 g.userData.rig={joints,targets:{},phase:0,speed:0,seated:false,hipHeight:1.06};
 return g;
}
export function seatedRig(g,value){const r=g.userData.rig;if(!r)return false;r.seated=value;return true}
export function beginMotion(g,dt,distance=0,time=0){
 const r=g.userData.rig;if(!r)return;
 r.speed=T.MathUtils.damp(r.speed,r.seated?0:Math.min(distance/Math.max(dt,.001),2.2),10,dt);
 r.phase+=distance*5.7;const a=r.speed/2.2;
 r.targets={};
 const sittingHip=Math.acos(T.MathUtils.clamp(((r.seatHeight??.66)+.06-.57)/.49,-.9,.35));
 for(const [side,s]of [['left',1],['right',-1]]){
  const wave=Math.sin(r.phase+(s===1?0:Math.PI));
  r.targets[side+'-leg']=[r.seated?sittingHip:wave*.42*a,0,0];
  r.targets[side+'-knee']=[r.seated?-sittingHip:-Math.max(0,-wave)*.78*a,0,0];
  r.targets[side+'-ankle']=[r.seated?0:Math.max(0,-wave)*.22*a,0,0];
  r.targets[side+'-arm']=[r.seated?.15:-wave*.32*a,0,s*.06];
  r.targets[side+'-elbow']=[r.seated?.8:.12+Math.max(0,wave)*.2*a,0,0];
 }
 r.targets.spine=[r.seated?.04:0,Math.sin(r.phase)*.035*a,0];
 r.targets.head=[0,0,0];
 // Small breathing motion only; keep the pelvis and feet grounded.
 g.getObjectByName('torso').scale.y=1+Math.sin(time*1.8)*.004;
}
export function poseArm(g,side,shoulder,elbow=0,spread=0){const r=g.userData.rig;if(!r)return;r.targets[side+'-arm']=[shoulder,0,spread];r.targets[side+'-elbow']=[elbow,0,0]}
export function finishMotion(g,dt){const r=g.userData.rig;if(!r)return;for(const [name,j]of Object.entries(r.joints)){const v=r.targets[name]||[0,0,0];for(const [i,axis]of ['x','y','z'].entries())j.rotation[axis]=T.MathUtils.damp(j.rotation[axis],v[i],16,dt)}g.updateWorldMatrix(true,true)}
export function handPosition(g,side='right'){return g.getObjectByName(side+'-grip').getWorldPosition(new T.Vector3())}

// Solve the shoulder/elbow/wrist chain to a prop's actual handle in world space.
export function reachHand(g,target,side='right'){
 const grip=g.getObjectByName(side+'-grip');
 const chain=['wrist','elbow','arm'].map(n=>g.getObjectByName(side+'-'+n));
 for(let i=0;i<10;i++)for(const joint of chain){
  g.updateWorldMatrix(true,true);
  const origin=joint.getWorldPosition(new T.Vector3()),end=grip.getWorldPosition(new T.Vector3());
  const a=end.sub(origin),b=target.clone().sub(origin);if(a.lengthSq()<1e-8||b.lengthSq()<1e-8)continue;
  const delta=new T.Quaternion().setFromUnitVectors(a.normalize(),b.normalize());
  const parent=joint.parent.getWorldQuaternion(new T.Quaternion());
  joint.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
 }
 g.updateWorldMatrix(true,true);
}
