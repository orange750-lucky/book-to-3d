import {makeHousewares,dressReadingCopy} from './housewares.js';
import {floorPose,applyFloorPose} from './floor-motion.js';
import {propPlacement} from './place-props.js';
import {createCake,drinkTransform} from './cake.js';
import {poseArm,handPosition,reachHand} from './character-rig.js';
import * as T from '../../vendor/three/three.module.js';
export function domesticActions({scene,root,hero,camera,pos,register,status,refresh,allowed,freeToRead=()=>true}){
 const placement=propPlacement({scene,pos,status,refresh});
 const cake=createCake(scene);
 const water=new T.MeshStandardMaterial({color:0x5cbbe7,transparent:true,opacity:.7});
 const {cup,can,surface,outlet}=makeHousewares(scene,water);
 const homeCup=cup.position.clone(),plant=root.getObjectByName('Plant pot'),soil=root.getObjectByName('Plant soil');let pose=null,lastPatch=null;let task=null,holding=false,cupHeld=false,reading=null; const shelfHomes=new Map();const state={drinks:0,waterings:0,holding:false,reading:false,bookMode:null,action:null,cakeRemaining:cake.total,cakeTotal:cake.total,cakeEaten:0};
 const bookView=new T.Group();bookView.name='手中打开的书';for(const side of [-1,1]){const page=new T.Mesh(new T.BoxGeometry(.22,.018,.32),new T.MeshStandardMaterial({color:0xf2ead8}));page.position.x=side*.11;page.rotation.z=side*.12;bookView.add(page)}dressReadingCopy(bookView);bookView.visible=false;bookView.userData.collidable=false;scene.add(bookView);
 const closedBook=new T.Group();closedBook.name='夹在手臂下的书';closedBook.userData.collidable=false;closedBook.visible=false;scene.add(closedBook);
 for(const [x,w,color]of [[0,.038,0xf0e8d3],[-.023,.008,0x354b54],[.023,.008,0x354b54]]){const part=new T.Mesh(new T.BoxGeometry(w,.34,.25),new T.MeshStandardMaterial({color}));part.position.x=x;closedBook.add(part)}
 function tucked(){return !!reading&&(Math.abs(pos.y)>.5||pos.z>4.2||!freeToRead())}
 function readBook(book){if(placement.falling(book)||task||holding||cupHeld||reading||!allowed())return;start('read',.8,()=>{reading=book;book.visible=false;state.reading=true;bookView.visible=true;status('正在看书，可以拿着书坐下或出门；点击桌面或地面可以放下，也可以回原书架按 G 归还。')})}
 const books=[];root.traverse(o=>{if(/^Book \d+$/.test(o.name))books.push(o)});for(const book of books){shelfHomes.set(book,book.getWorldPosition(new T.Vector3()));register(book,'拿书阅读',()=>readBook(book),2.5)}
 function canReturnBook(){if(!reading)return false;const origin=shelfHomes.get(reading),floor=Math.round(origin.y/8)*8;return Math.abs(pos.y-floor)<.3&&Math.hypot(pos.x-origin.x,pos.z-origin.z)<=1.5}
 function closeBook(){if(!reading)return;if(!canReturnBook()){status('请回到原来拿书的书架旁，再按 G 放回；书仍在你手里。');return;}root.attach(reading);reading.position.copy(root.worldToLocal(shelfHomes.get(reading).clone()));reading.rotation.set(0,0,0);reading.visible=true;reading=null;refresh();bookView.visible=false;closedBook.visible=false;state.reading=false;state.bookMode=null;hero().getObjectByName('left-arm').rotation.x=0;hero().getObjectByName('head').rotation.x=0;status('书已放回原处。')}
 const stream=new T.Mesh(new T.CylinderGeometry(.018,.028,.5,8),water);stream.visible=false;stream.userData.collidable=false;scene.add(stream);
 function start(kind,duration,done){task={kind,duration,done,start:performance.now()};state.action=kind}
 function pickCup(){
  if(task||holding||reading||cupHeld||placement.falling(cup)||!allowed())return;
  const low=!!state.groundedCup;
  if(low && Math.hypot(cup.position.x-pos.x,cup.position.z-pos.z)>.88){status('走近地上的杯子，再蹲下拾取。');return}
  if(low)status('蹲下拾起水杯…');
  start(low?'crouchCup':'liftCup',low?1.8:.45,()=>{cupHeld=true;state.cupHeld=true;status('点击桌面放杯子，点击地面松手。按 E 喝水。')});
  if(low){
   task.yaw=Math.atan2(pos.x-cup.position.x,pos.z-cup.position.z);
   task.handle=cup.localToWorld(new T.Vector3(.11,.13,0));
   task.tipped=cup.quaternion.clone();
  }
 }
 function step(from,to){
  const patch=placement.wetPatch(from,to);
  if(!patch){lastPatch=null;return}
  if(patch===lastPatch||task)return;
  lastPatch=patch;state.slips=(state.slips||0)+1;
  status('脚下一滑！');start('slip',2.15,()=>status('站稳了，可以继续走。'));
 }
 function drink(){
  if(!cupHeld||task)return;
  if(!surface.visible){status('杯子已经空了。');return}
  homeCup.copy(cup.position);
  start('drink',2.1,()=>{surface.position.y-=.03;surface.scale.setScalar(.84+.16*Math.max(0,surface.position.y/.18));surface.visible=surface.position.y>.025;state.drinks++;status('杯子仍在手中，可以点击桌面放下。')});
 }
 function place(hit){
  if(task)return false;
  const object=reading|| (cupHeld?cup:holding?can:null);
  if(!object)return false;
  const kind=reading?'book':cupHeld?'cup':'can';
  const impact=kind==='cup'?()=>{state.groundedCup=true;if(surface.visible){surface.visible=false;placement.spill(hit.point);state.spilled=true;status('水杯落地翻倒，水洒了。')}}:null;
  if(!placement.release(object,kind,hit,impact,reading?handPosition(hero()):null))return false;
  if(kind==='cup')state.groundedCup=false;
  reading=null;holding=false;cupHeld=false;
  bookView.visible=closedBook.visible=false;
  Object.assign(state,{reading:false,bookMode:null,holding:false,cupHeld:false});
  status('物品已松手，可以到新位置再次拿起。');return true;
 }
 function pick(){if(placement.falling(can)||task||holding||cupHeld||reading||!allowed())return;start('pick',.7,()=>{holding=true;state.holding=true;status('拿着浇水壶，靠近植物按 E 浇水，点击桌面或地面放下。')})}
 function putBack(){if(task)return;if(reading){closeBook();return}if(holding||cupHeld)status('点击附近的桌面或地面来放下物品。')}
 function pour(){if(task||!holding)return;if(!plant||plant.getWorldPosition(new T.Vector3()).distanceTo(pos)>1.6){status('请先靠近公寓里的植物；点击附近的桌面或地面可以放下。');return}start('pour',2.4,()=>{stream.visible=false;state.waterings++;if(soil){soil.material=soil.material.clone();soil.material.color.multiplyScalar(.75)}status('浇好了。可以继续拿着壶，或点击附近的桌面放下。')})}
 function eatCake(){if(task||holding||cupHeld||reading||!allowed())return;const piece=cake.pieces.filter(p=>p.visible).sort((a,b)=>cake.group.localToWorld(a.userData.scoop.clone()).distanceToSquared(pos)-cake.group.localToWorld(b.userData.scoop.clone()).distanceToSquared(pos))[0];if(!piece){status('蛋糕已经吃完了，只剩空盘和勺子。');return}
  start('cake',3.2,()=>{cake.resetSpoon();hero().getObjectByName('mouth').scale.y=1;status(state.cakeRemaining?`吃了一口蛋糕，还剩 ${state.cakeRemaining} 口。点击蛋糕或勺子可以继续。`:'蛋糕吃完了，盘子已经空了。')});
  task.piece=piece;task.scooped=false;task.swallowed=false;task.scoop=cake.group.localToWorld(piece.userData.scoop.clone());status('拿起勺子，舀一口蛋糕…');
 }
 register(cake.group,'舀一口蛋糕吃',eatCake,1.55);register(cake.spoon,'拿勺子吃蛋糕',eatCake,1.55);
 register(cup,'拿起水杯',pickCup,2);register(can,'拿起浇水壶',pick,2.5);if(plant)register(plant,'给植物浇水（先拿壶）',()=>holding?pour():status('先到书架旁拿浇水壶。'),2);
 function alignGrip(object){const offset=object===cup?new T.Vector3(.11,.13,0):object===can?new T.Vector3(-.13,.29,0):new T.Vector3();object.position.copy(handPosition(hero())).sub(offset.applyQuaternion(object.quaternion))}
 function hand(object){object.userData.collidable=false;const h=hero();object.position.copy(handPosition(h));object.rotation.set(0,h.rotation.y,0);alignGrip(object);object.visible=true;
 // In first person, retain the same hand-relative prop rather than moving it to the camera.
 }
 function syncHeld(){const h=hero();if(!h)return;
 if(pose)applyFloorPose(h,pose);
 if(task?.kind==='crouchCup'){
   const rest=handPosition(h);
   const grasp=T.MathUtils.smoothstep(task.progress,.17,.49)*(1-T.MathUtils.smoothstep(task.progress,.54,.92));
   reachHand(h,rest.lerp(task.handle,grasp));
   if(task.progress>=.51){
     cupHeld=true;state.cupHeld=true;cup.userData.collidable=false;
     const upright=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),h.rotation.y);
     cup.quaternion.slerpQuaternions(task.tipped,upright,T.MathUtils.smoothstep(task.progress,.55,.91));
     alignGrip(cup);
   }
 }
 if(reading){const closed=tucked();state.bookMode=closed?'tucked':'open';bookView.visible=!closed;closedBook.visible=closed;if(closed){closedBook.position.copy(h.localToWorld(new T.Vector3(-.255,1.40,.015)));closedBook.quaternion.copy(h.getWorldQuaternion(new T.Quaternion()))}else{hand(bookView);const other=handPosition(h,'left');bookView.position.add(other).multiplyScalar(.5);bookView.rotation.x=.22}}
 if(cupHeld&&task?.kind!=='drink'&&task?.kind!=='crouchCup')hand(cup);
 if(holding||task?.kind==='pick'||task?.kind==='pour')hand(can);
 if(task?.kind==='drink'){const t=Math.min((performance.now()-task.start)/1000/task.duration,1),mouth=h.getObjectByName('mouth').getWorldPosition(new T.Vector3());const pose=drinkTransform(homeCup,mouth,h.rotation.y,t);cup.position.copy(pose.position);cup.quaternion.copy(pose.quaternion);cup.userData.collidable=false;cup.visible=true;reachHand(h,cup.localToWorld(new T.Vector3(.11,.13,0)))}
 if(task?.kind==='cake'){
  const t=Math.min((performance.now()-task.start)/1000/task.duration,1),mouth=h.getObjectByName('mouth').getWorldPosition(new T.Vector3());
  cake.spoon.userData.collidable=false;const turn=T.MathUtils.smoothstep(t,.30,.62)*(1-T.MathUtils.smoothstep(t,.76,1));const wristTurn=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(.85,-.45,.12).normalize());cake.spoon.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),h.rotation.y).multiply(new T.Quaternion().slerp(wristTurn,turn));
  if(t<.30)cake.spoon.position.lerpVectors(cake.home,task.scoop,T.MathUtils.smoothstep(t,0,.30));
  else if(t<.62){const k=T.MathUtils.smoothstep(t,.30,.62);cake.spoon.position.lerpVectors(task.scoop,mouth,k);cake.spoon.position.y+=Math.sin(k*Math.PI)*.12;}
  else if(t<.76)cake.spoon.position.copy(mouth);
  else cake.spoon.position.lerpVectors(mouth,cake.home,T.MathUtils.smoothstep(t,.76,1));
  reachHand(h,cake.spoon.localToWorld(new T.Vector3(0,0,.23)));
 }

 if(task?.kind==='pour'){can.rotateZ(-.7);alignGrip(can);const t=Math.min((performance.now()-task.start)/1000/task.duration,1);const start=outlet.getWorldPosition(new T.Vector3()),end=plant.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.24,0));const d=end.clone().sub(start);stream.position.copy(start).add(end).multiplyScalar(.5);stream.scale.y=d.length()/.5;stream.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());stream.visible=t>.2&&t<.85}
 }
 function update(dt){pose=null;placement.update(dt);const h=hero();if(!h)return;
 if(reading){if(tucked()){poseArm(h,'left',.08,.42,-.10)}else{poseArm(h,'right',.4,1.05,-.18);poseArm(h,'left',.4,1.05,.18);h.userData.rig.targets.head=[.15,0,0]}}
 if(holding||cupHeld)poseArm(h,'right',.25,.8);
 if(!task)return;
 const now=performance.now(),isFloorAction=task.kind==='slip'||task.kind==='crouchCup';
 // Keep contact and recovery visible even if rendering stalls for a frame.
 const elapsed=isFloorAction?(task.elapsed||0)+Math.min(.14,(now-(task.lastFrame??task.start))/1000):(now-task.start)/1000;
 task.elapsed=elapsed;task.lastFrame=now;
 const t=Math.min(elapsed/task.duration,1),lift=Math.sin(Math.PI*t);
 if(task.kind==='slip'||task.kind==='crouchCup'){
  task.progress=t;pose=floorPose(task.kind,t);
  if(task.kind==='crouchCup')poseArm(h,'right',.35+pose.depth*.45,.2);
 }else if(task.kind==='cake'){if(t>=.30&&!task.scooped){task.scooped=true;cake.take(task.piece);state.cakeRemaining=cake.remaining();cake.bite.visible=true}if(t>=.68&&!task.swallowed){task.swallowed=true;cake.bite.visible=false;state.cakeEaten++}h.getObjectByName('mouth').scale.y=t>.58&&t<.78?2.5:1;poseArm(h,'right',.65,1.2)}
 else if(task.kind==='drink')poseArm(h,'right',.35+.65*lift,.8+1.1*lift,-.25*lift);
 else if(task.kind==='pour')poseArm(h,'right',.65,.65);
 else {poseArm(h,'right',.75*lift,.8*lift);if(task.kind==='read')poseArm(h,'left',.75*lift,.8*lift)}
 if(t===1){const done=task.done;task=null;state.action=null;done()}}

 return {cake,update,place,step,viewPose:()=>pose, pickupYaw:()=>task?.kind==='crouchCup'?task.yaw:null,syncHeld,state,busy:()=>!!task,holding:()=>holding||cupHeld||!!reading,blockingHands:()=>holding||cupHeld,hasBook:()=>!!reading,canReturnBook,interact:()=>cupHeld?drink():reading?status('书仍在手里，需要回到书架旁按 G 放回。'):pour(),putBack,label:()=>cupHeld?'喝水（E）· 点击桌面或地面放下':reading?(canReturnBook()?'书架旁 · G 放回书':'拿着书 · 点击桌面或地面放下'):plant&&plant.getWorldPosition(new T.Vector3()).distanceTo(pos)<1.6?'给植物浇水（E）':'拿着浇水壶 · 点击桌面或地面放下'};
}
