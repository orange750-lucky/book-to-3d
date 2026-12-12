import {seatedRig} from './character-rig.js';
import * as T from '../../vendor/three/three.module.js';
export function repairBuilding(root){
 const report={shaftCuts:[],removed:[],chairs:[]};root.updateMatrixWorld(true);
 const remove=o=>{report.removed.push(o.name);o.removeFromParent()};
 // Reserve an aisle between the back row and the stage. Shift each complete
 // place setting before chairs are grouped and replacement props are fitted.
 const rowOffsets = [-1.4, -1.9, -2.7];
 for (const part of root.children) {
  const match = /^(?:Ballroom chair|Banquet chair|Banquet table(?: pedestal)?|Table cloth|Centrepiece|Ballroom glass|Plate) ([1-3])(?:[ .]|$)/.exec(part.name);
  if (match) part.position.x += rowOffsets[Number(match[1]) - 1];
 }
 root.updateMatrixWorld(true);
 // One solid leaf per entrance. The old "inner leaf" was a second displaced door.
 for(const prefix of ['Apartment','Penthouse','Ballroom']){
  const base=prefix+' entry door';
  const duplicate=root.getObjectByName(base+' inner door leaf');if(duplicate)remove(duplicate);
  const innerInset=root.getObjectByName(base+' inner door inset');if(innerInset)innerInset.position.z=.0775;
  const innerHandle=root.getObjectByName(base+' inner handle');if(innerHandle){innerHandle.position.z=.12;innerHandle.scale.z*=-1;}
 }
 // The lift sweeps through this rectangular opening on every floor.
 const hole={x0:-1.65,x1:1.65,z0:9.4,z1:12.7};
 for(const o of [...root.children]){
  if(o.name==='Elevator handrail'||o.name==='Elevator car ceiling'||o.name.startsWith('Banquet chair ')){remove(o);continue}
  if(!/^(Corridor (floor|ceiling|outer rail)|Elevator landing floor|.* corridor base trim)/.test(o.name))continue;
  const b=new T.Box3().setFromObject(o),a=b.min,c=b.max;
  // The entrance baseboard is in front of the shaft, at z≈8.9.
  // Cut its doorway too, without deleting the trim along the rest of the wall.
  const entranceTrim=/corridor base trim/.test(o.name);
  const x0=Math.max(a.x,hole.x0),x1=Math.min(c.x,hole.x1),z0=Math.max(a.z,entranceTrim?8.4:hole.z0),z1=Math.min(c.z,hole.z1);
  if(x0>=x1||z0>=z1)continue;
  const pieces=[[a.x,x0,a.z,c.z],[x1,c.x,a.z,c.z],[x0,x1,a.z,z0],[x0,x1,z1,c.z]];
  for(const [i,[l,r,f,k]] of pieces.entries()){if(r-l<.001||k-f<.001)continue;const mesh=new T.Mesh(new T.BoxGeometry(r-l,c.y-a.y,k-f),o.material);mesh.name=o.name+' shaft edge '+i;mesh.position.set((l+r)/2,(a.y+c.y)/2,(f+k)/2);root.add(mesh)}
  report.shaftCuts.push(o.name);o.removeFromParent();
 }
 // Flush car floor: no raised threshold, and bridge the former 25cm entrance gap.
 const carFloor=root.getObjectByName('Elevator car floor');
 if(carFloor){const b=new T.Box3().setFromObject(carFloor);carFloor.position.y-=b.max.y;const depth=b.max.z-b.min.z;carFloor.scale.z*=(depth+.25)/depth;carFloor.position.z-=.125;}
 root.updateMatrixWorld(true);
 const seats=[];root.traverse(o=>{if(/^(Ballroom chair |Suite chair ).* rounded seat$/.test(o.name))seats.push(o)});
 for(const seat of seats){const prefix=seat.name.replace(' rounded seat','');const parts=[];root.traverse(o=>{if(o.name.startsWith(prefix+' '))parts.push(o)});const bounds=new T.Box3();for(const p of parts)bounds.union(new T.Box3().setFromObject(p));
  // The two outward chairs on the last row intersect the front wall.
  if(prefix.startsWith('Ballroom')&&(/ [FB]$/.test(prefix)||bounds.max.z>5.7||bounds.min.z< -5.7||bounds.max.x>11.7||bounds.min.x< -11.7)){parts.forEach(remove);continue}
  const group=new T.Group();group.name=prefix;root.add(group);const point=seat.getWorldPosition(new T.Vector3());group.position.copy(point);group.updateMatrixWorld(true);for(const p of parts)group.attach(p);
  const back=group.getObjectByName(prefix+' curved back').getWorldPosition(new T.Vector3());const forward=point.clone().sub(back);forward.y=0;forward.normalize();
  group.userData.seat={height:.66,yaw:Math.atan2(-forward.x,-forward.z),floor:prefix.startsWith('Ballroom')?-8:8};report.chairs.push(group);
 }
 // Extend the shaft above the top landing; its original walls stopped at 8.5m.
 for(const name of ['Elevator shaft left','Elevator shaft right','Elevator shaft back']){const o=root.getObjectByName(name);if(o){o.scale.y*=20.5/17;o.position.y=1.75}}
 root.updateMatrixWorld(true);return report;
}
export function seatedPose(hero,seated){
 if(seatedRig(hero,seated))return;
 for(const p of hero.children){p.userData.standing??={position:p.position.clone(),scale:p.scale.clone(),rotation:p.rotation.clone(),visible:p.visible};const s=p.userData.standing;p.position.copy(s.position);p.scale.copy(s.scale);p.rotation.copy(s.rotation);p.visible=s.visible}
 for(const o of [...hero.children])if(o.userData.sittingPart)hero.remove(o);
 if(!seated)return;
 const torso=hero.getObjectByName('torso');torso.scale.y=.6;torso.position.y-=.4;
 for(const n of ['head','hair','left-eye','right-eye','mouth'])hero.getObjectByName(n).position.y-=.55;
 for(const side of ['left','right']){const arm=hero.getObjectByName(side+'-arm');arm.position.y-=.45;hero.getObjectByName(side+'-leg').visible=false;hero.getObjectByName(side+'-shoe').position.z=-.65;
  for(const [name,y,z,length,rot] of [['thigh',.7,-.3,.4,Math.PI/2],['shin',.35,-.6,.45,0]]){const m=new T.Mesh(new T.CapsuleGeometry(.105,length,4,8),torso.material);m.name=side+'-'+name;m.position.set(side==='left'?-.14:.14,y,z);m.rotation.x=rot;m.userData.sittingPart=true;hero.add(m)}
 }
}
