import {propPlacement} from './place-props.js';
import {advanceDoor,doorObstructed} from './door-motion.js';
import {poseArm,handPosition} from './character-rig.js';
import * as T from '../../vendor/three/three.module.js';
export function playerActions({hero:avatar,scene,pos,status,refresh,solids,blocked,isSeated,isRiding,invited}){
 let gesture=null,held=null,bell='idle';const eaten=new Set();
 const placement=propPlacement({scene,pos,status,refresh});
 let buffet=null;
 const stats={bell,eaten:0,action:null};
 function animate(kind,duration,done,tick=()=>{}){if(gesture)return false;gesture={kind,start:performance.now(),duration,done,tick};stats.action=kind;return true}
 function chime(){const a=new AudioContext();const gain=a.createGain();gain.connect(a.destination);gain.gain.setValueAtTime(.04,a.currentTime);gain.gain.exponentialRampToValueAtTime(.001,a.currentTime+.9);for(const [f,d]of [[880,0],[660,.3]]){const o=a.createOscillator();o.frequency.value=f;o.connect(gain);o.start(a.currentTime+d);o.stop(a.currentTime+d+.4)}setTimeout(()=>a.close(),1100)}
 function ring(){if(gesture||isSeated()||isRiding())return;if(!invited()){status('请先接听邀请电话，再来按套房门铃。');return}bell=stats.bell='waiting';chime();status('正在按门铃，等待套房内回应…');animate('bell',1.3,()=>{bell=stats.bell='ready';status('套房内：请进！现在可以开门。')})}
 function doorLabel(d){if(d.suite&&bell!=='ready')return bell==='waiting'?'等待门铃回应…':'套房：按门铃';if(Number.isFinite(d.blockedTarget))return d.blockedTarget===0?'继续关门':'继续开门';if(d.mate)return d.open?'关闭双扇门':'打开双扇门';return d.open?'关门':'开门'}
 function door(d){if(gesture||isSeated()||isRiding())return;if(d.suite&&bell!=='ready'){ring();return}
 const from=d.hinge.rotation.y,to=Number.isFinite(d.blockedTarget)?d.blockedTarget:(d.open?0:Math.PI/2);let obstructed=false;
 animate('door',.85,()=>{d.open=Math.abs(d.hinge.rotation.y)>.01;d.blockedTarget=obstructed?to:null;refresh();status(obstructed?'门被挡住，已停在当前位置。移开阻挡后按 E 继续，或选择反向开关门。':d.open?'门已打开。':'门已关闭。')},t=>{if(obstructed)return;const target=T.MathUtils.lerp(from,to,T.MathUtils.smoothstep(t,.2,1));obstructed=!advanceDoor(d,target,()=>doorObstructed(d,pos,solids));refresh()});}
 function reverseDoor(d){if(gesture)return;d.blockedTarget=d.blockedTarget===0?Math.PI/2:0;door(d)}
 function moveChair(chair){if(gesture||held||isSeated()||isRiding()||!chair?.userData.seat||chair.userData.seat.fixed)return;const from=chair.position.clone(),away=from.clone().sub(pos);away.y=0;if(away.length()<.01)away.set(0,0,1);away.normalize().multiplyScalar(.65);const to=from.clone().add(away);const box=new T.Box3().setFromObject(chair);const proposed=box.clone().translate(away);const children=new Set();chair.traverse(o=>children.add(o));
 const floor=chair.userData.seat.floor,bound=floor===-8?11.7:7.7,zbound=floor===-8?5.7:3.7;
 // Check the entire swept volume, not just the final position.
 const sweeps=[...children].filter(o=>o.isMesh).map(o=>{const b=new T.Box3().setFromObject(o);return b.clone().union(b.clone().translate(away))});if(proposed.min.x< -bound||proposed.max.x>bound||proposed.min.z< -zbound||proposed.max.z>zbound||solids.some(o=>!children.has(o)&&o.visible&&!o.userData.walkSupport&&sweeps.some(b=>o.userData.collisionBox?.intersectsBox(b)))){status('这个方向没有足够空间，换到椅子的另一侧再挪动。');return}
 animate('push',.9,()=>{refresh();status('椅子已挪动，可以坐下。')},t=>{chair.position.lerpVectors(from,to,T.MathUtils.smoothstep(t,0,1));chair.updateWorldMatrix(true,true);refresh()});}
 function dessert(model, requested) {
  if (gesture || held || isSeated() || isRiding()) return;
  const available = [];
  model.traverseVisible(item => {
   if (/^Dessert \d+ \d+$/.test(item.name) && !item.userData.plated && !placement.falling(item) && !eaten.has(item.name)) available.push(item);
  });
  const point = new T.Vector3();
  const food = requested
   ? available.find(item => item === requested)
   : available.sort((a,b) => a.getWorldPosition(point).distanceToSquared(pos)
     - b.getWorldPosition(point).distanceToSquared(pos))[0];
  if (!food) {
   status(available.length ? '这份甜点已被取走。' : '甜点已经拿完了。');
   return;
  }
  animate('take', .9, () => {
   buffet=model;
   held=food;
   scene.attach(food);
   held.userData.collidable=false;
   held.userData.interactionPoint=new T.Vector3(0,Infinity,0);
   syncHeld();
   status('已拿到'+(food.userData.dessertLabel || '甜点')+'，按 E 吃掉，也可以点击桌面放下。');
  });
 }
 function eat(){if(!held||gesture)return;animate('eat',1.5,()=>{eaten.add(held.name);held.visible=false;held.removeFromParent();held=null;stats.eaten++;status('吃完了甜点。')});}
 function place(hit){
  if(!held||gesture||!placement.release(held,'dessert',hit))return false;
  buffet.attach(held);delete held.userData.interactionPoint;held=null;
  refresh();status('甜点已放下，可以再次拿起。');return true;
 }
 function syncHeld(){const hero=avatar();if(held&&hero){held.position.copy(handPosition(hero));held.visible=true}}
 function update(dt){placement.update(dt);const hero=avatar();if(!hero)return;const t=gesture?Math.min((performance.now()-gesture.start)/1000/gesture.duration,1):0;
 if(held)poseArm(hero,'right',.35,1.05);
 if(gesture){const lift=Math.sin(Math.PI*t),kind=gesture.kind;
  if(kind==='eat')poseArm(hero,'right',.35+.65*lift,1.05+.85*lift,-.25*lift);
  else {poseArm(hero,'right',.95*lift,.65*lift);if(kind==='push')poseArm(hero,'left',.95*lift,.65*lift)}
  gesture.tick(t);if(kind==='eat')hero.getObjectByName('mouth').scale.y=1+3*Math.abs(Math.sin(t*25));
  if(t===1){const done=gesture.done;gesture=null;stats.action=null;hero.getObjectByName('mouth').scale.y=1;done()}
 }
 }

 return {door,doorLabel,reverseDoor,ring,moveChair,dessert,eat,place,update,syncHeld,stats,busy:()=>!!gesture,holding:()=>!!held};
}
