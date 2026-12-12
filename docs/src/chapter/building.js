import {refineFurnishings} from './furniture-finish.js';
import {finishArchitecture} from './architectural-finish.js';
import {finishCorridors} from './corridor-finish.js';
import {installGuestRooms} from './guest-rooms.js';
import {createGuestEncounters} from './guest-encounters.js';
import {playFlashback} from './flashback.js';
import {buffetPlates} from './buffet-plates.js';
import {refineDesk} from './desk-detail.js';
import {installDessertDetail} from './dessert-detail.js';
import {installRoomControls} from './room-controls.js';
import {refineWindows} from './window-detail.js';
import {refineDoors} from './door-detail.js';
import {refineBookcase} from './bookcase-detail.js';
import {refinePlants} from './plant-detail.js';
import {finishInteriors,lightRooms} from './interior-finish.js';
import {attachAvatar} from './import-avatar.js';
import {installSuite} from './import-suite.js';
import {installBallroom} from './import-ballroom.js';
import {installDesktop} from './import-desktop.js';
import {installControls,groundActorOnStage} from './building-controls.js';
import {installSelectedProps} from './selected-props.js';
import {computerGame} from './block-game.js';
import {beginMotion,finishMotion} from './character-rig.js';
import * as T from '../../vendor/three/three.module.js';
import {GLTFLoader} from '../../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {person,effects} from './character-effects.js';
import {repairBuilding,seatedPose} from './building-repairs.js';
import {chapterStory} from './chapter-story.js';
import {playerActions} from './player-actions.js';
import {walkBlockers} from './walk-collision.js';
import {domesticActions} from './domestic-actions.js';
import {dialogueVoice} from './dialogue-voice.js';
import {spokenReply} from './spoken-lines.js';
const voice=dialogueVoice(document.querySelector('#dialog'));let domestic=null;
let actions=null, guestRooms, guestEncounters, watchingFilm=false;
function inCutscene(){return watchingFilm||!!guestEncounters?.active}
function watchFlashback(done){
  keys.clear();drag=null;watchingFilm=true;
  playFlashback(()=>{watchingFilm=false;keys.clear();done()});
}
const skinUpdates=[];let plates,updateRoomLight,roomControls;
let facingYaw=0;
let seated=null;
let animationEffects=null;
const $=s=>document.querySelector(s), scene=new T.Scene(),camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.06,100);
scene.background=new T.Color('#89949c');const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;document.body.prepend(renderer.domElement);
scene.add(new T.HemisphereLight(0xffffff,0x948778,1.45));const sun=new T.DirectionalLight(0xffecd2,1.85);sun.position.set(4,20,8);scene.add(sun);
let model,hero,third=false,yaw=0,pitch=0,level=0,answered=false,suiteDone=false,near=null,drag=null,speaking=null,ride=null,elevatorOpen=false;
const pos=new T.Vector3(1.8,0,2.6),keys=new Set(),interactions=[],solids=[],doors=[],npcs=[],car=new T.Group();scene.add(car);
let liftDoorFraction=0,liftDoorTarget=0,liftWasOccupied=false,liftCloseDelay=null;
const game=computerGame({onOpen:()=>{keys.clear();drag=null;closeDialog()},onClose:()=>keys.clear()});window.addEventListener('blur',()=>{if(game.active())game.state.paused=true});
const state={ready:false,answered:false,suiteDone:false};window.__building={state:()=>({...state,level,position:pos.toArray(),elevatorOpen,riding:!!ride}),camera,game:game.state};
function status(s){$('#status').textContent=s}
function actionLabel(action){return typeof action.label==='function'?action.label():action.label}
function actionPoint(action){const grip=action.object.userData.doorGrip;if(grip)return action.object.localToWorld(new T.Vector3(...grip));return action.object.userData.interactionPoint?.clone()||action.object.getWorldPosition(new T.Vector3())}
function addAction(object,label,fn,range=2.3){interactions.push({object,label,fn,range});}
function setDialogue(name,line,choices=[],anchor=null,spoken=''){speaking=anchor;$('#dialog').hidden=false;$('#speaker').textContent=name;$('#line').textContent=line;$('#bubble').textContent=line;$('#bubble').hidden=!anchor;$('#choices').replaceChildren();for(const [label,fn] of choices){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('#choices').append(b)}voice.say(name,spoken||"You can review your choices here.")}
function closeDialog(){voice.stop();$('#dialog').hidden=true;$('#bubble').hidden=true;speaking=null;keys.clear()}
$('#close').onclick=closeDialog;
const story=chapterStory({
 show:(who,line,choices,anchor,spoken)=>{let actor=anchor;if(anchor){if(who.startsWith('LeCun'))actor=npcs.find(n=>n.userData.label==='LeCun'&&Math.abs(n.position.y-level)<1)||anchor;else if(who.startsWith('Mark'))actor=npcs.find(n=>n.userData.label==='Mark'&&Math.abs(n.position.y-level)<1)||anchor;else if(who.startsWith('Schroepfer'))actor=npcs.find(n=>n.userData.label==='Schroepfer')||anchor;}setDialogue(who,line,choices,actor,spoken)},
 close:closeDialog,status,watchFlashback,onPhone:()=>{answered=true;state.answered=true},onSuite:()=>{suiteDone=true;state.suiteDone=true},onEnd:()=>{state.chapterComplete=true}
});
window.__building.story=story.progress;
const progressButton=document.createElement('button');progressButton.textContent='剧情进度 / 继续阅读';progressButton.onclick=()=>{if(!inCutscene())story.resume()};document.querySelector('header').append(progressButton);
function phone(){answered=true;state.answered=true;story.startPhone()}
function suiteTalk(npc){story.startSuite(npc)}
function partyTalk(npc){story.startParty(npc)}
$('#talk').onsubmit=e=>{e.preventDefault();const q=$('#text').value.trim();if(!q)return;const reply=story.reply(q);$('#line').textContent=reply;$('#bubble').textContent=reply;voice.say($('#speaker').textContent,spokenReply(q));$('#text').value=''};
function registerSolid(mesh){if(mesh.isMesh&&!solids.includes(mesh)){mesh.userData.walkSupport=/^(floor$|.* floor(?: |$)|.* rug$|.* carpet$|.* threshold$)/i.test(mesh.name);solids.push(mesh)}}
window.__building.collisionAudit=()=>{const missing=[];let count=0;scene.traverse(o=>{if(!o.isMesh)return;for(let p=o;p;p=p.parent)if(p===hero||p.userData.collidable===false||!p.visible)return;count++;if(!solids.includes(o))missing.push(o.name)});return {physicalMeshes:count,unregistered:missing}};
async function setup(root){model=root;scene.add(root);root.updateMatrixWorld(true);
 const repair=repairBuilding(root);window.__building.repairs={shaftCuts:repair.shaftCuts,removed:repair.removed,seats:repair.chairs.length};
 status('正在加载吊灯、酒杯和茶具…');
 window.__building.selectedProps=await installSelectedProps(root,renderer);
 const [avatarModel,suiteModel,desktopModel,diningModel]=await Promise.all(['3d_person','living_room_interior_free','desktop_computer','dining-furniture'].map(async name=>(await new GLTFLoader().loadAsync('./assets/user-models/'+name+'.glb')).scene));
 const importedSeats=installSuite(root,suiteModel);
 for(const seat of importedSeats)addAction(seat,'坐沙发：'+seat.name,()=>sit(seat),2.2);
 installBallroom(root,diningModel,repair.chairs);
 finishInteriors(root);
 refineDesk(root);
 for(const chair of repair.chairs.filter(o=>o.parent))addAction(chair,'坐下：'+chair.name,()=>sit(chair),2.1);
 const sofaCushions=[];root.traverse(o=>{if(/^(Seat cushion \d+|Penthouse cushion \d+)$/.test(o.name))sofaCushions.push(o)});
 for(const cushion of sofaCushions){const suite=cushion.name.startsWith('Penthouse'),floor=suite?8:0;const b=new T.Box3().setFromObject(cushion),center=b.getCenter(new T.Vector3());const front=suite?1:-1;const seat=new T.Object3D();seat.name=(suite?'套房':'公寓')+'沙发座位 '+cushion.name.match(/\d+$/)[0];seat.position.set(center.x,b.max.y,center.z+front*.12);seat.userData.seat={height:b.max.y-floor,yaw:suite?Math.PI:0,floor,fixed:true};root.add(seat);addAction(seat,'坐沙发：'+seat.name,()=>sit(seat),2.2);}
 for(const name of ['Apartment corridor wall panel','Penthouse corridor wall panel','Ballroom corridor wall panel'])root.getObjectByName(name)?.removeFromParent();
 const phoneParts=root.children.filter(o=>o.name.startsWith('Phone '));
 const deskBounds=new T.Box3().setFromObject(root.getObjectByName('Desk top'));
 const phoneBounds=new T.Box3().setFromObject(root.getObjectByName('Phone base'));
 for(const o of phoneParts){
  o.position.x-=Math.max(0,phoneBounds.max.x-deskBounds.max.x+.035);
  o.position.y+=deskBounds.max.y-phoneBounds.min.y;
 }
 root.updateMatrixWorld(true);
 animationEffects=effects(root);window.__building.effects=()=>animationEffects.status();
 actions=playerActions({hero:()=>hero,scene,pos,status,refresh:refreshBounds,solids,blocked:collides,isSeated:()=>!!seated,isRiding:()=>!!ride,invited:()=>answered});window.__building.actions=actions.stats;
 refineBookcase(root);
 domestic=domesticActions({refresh:refreshBounds,scene,root,hero:()=>hero,camera,pos,register:addAction,status,allowed:()=>!plates?.state.carrying&&!seated&&!ride&&!actions.busy()&&!actions.holding(),freeToRead:()=>!actions.busy()&&!actions.holding()&&!ride&&!game.active()});window.__building.domestic=domestic.state;
 plates=buffetPlates({root,scene,pos,cake:domestic.cake,hero:()=>hero,status,register:addAction,refresh:refreshBounds,
   available:()=>!ride&&!domestic.holding()&&!domestic.busy()&&!actions.busy()&&!actions.holding(),
   onEaten:()=>actions.stats.eaten++});
 window.__building.plate=plates.state;
 function takeDessert(room,item){if(plates.state.carrying)plates.serve(item);else if(!domestic.holding())actions.dessert(room,item)}
 installDessertDetail(root,addAction,takeDessert);
 const desserts=root.getObjectByName('Dessert station body');
 if(desserts)addAction(desserts,()=>plates.state.carrying?'装一份茶歇':'伸手拿一块甜点',()=>takeDessert(root),3.5);
window.__building.inspect=()=>({actions:interactions.map(a=>({name:a.object.name,label:actionLabel(a),position:actionPoint(a).toArray()})),blocked:collides(pos),near:near? actionLabel(near):null});
 root.traverse(o=>{if(o.isLight||o.isCamera)o.visible=false;if(o.isMesh){o.material.side=T.DoubleSide;registerSolid(o)}});
 refinePlants(root);
 refineWindows(root);
 // Keep the actual doorway clear where the original two front-wall sections overlap.
 for(const [name,x,width] of [['Penthouse front wall L',-4.7,6.6],['Penthouse front wall R',4.7,6.6]]){const o=root.getObjectByName(name);if(o){const b=new T.Box3().setFromObject(o);o.scale.x*=width/(b.max.x-b.min.x);o.position.x=x}}
 refineDoors(root);
 for(const prefix of ['Apartment','Penthouse','Ballroom']){
  const hinge=root.getObjectByName(prefix+' entry door hinge');
  if(!hinge)continue;
  const mate=root.getObjectByName(prefix+' entry door right hinge');
  const d={hinge,mate,open:false,blockedTarget:null,suite:prefix==='Penthouse'};
  doors.push(d);
  for(const pivot of [hinge,mate].filter(Boolean))addAction(pivot,()=>actions.doorLabel(d),()=>actions.door(d),3.6);
 }
 const phoneObject=root.getObjectByName('Phone base');if(phoneObject)addAction(phoneObject,'接听电话',phone,2.5);
 const desktop=installDesktop(root,desktopModel,()=>{state.computerOn=true;game.open()});
 addAction(desktop.object,'电脑：打开方块小游戏',()=>desktop.activate(game.texture),2.5);
 const signCanvas=document.createElement('canvas');signCanvas.width=768;signCanvas.height=160;
 const ctx=signCanvas.getContext('2d');ctx.fillStyle='#20343b';ctx.fillRect(0,0,768,160);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 48px sans-serif';ctx.fillText('1F · 宴会厅 / BALLROOM',384,65);ctx.font='32px sans-serif';ctx.fillText('靠近按 E 或点击门开关',384,122);
 const sign=new T.Mesh(new T.PlaneGeometry(3.1,.65),new T.MeshBasicMaterial({map:new T.CanvasTexture(signCanvas),side:T.DoubleSide}));sign.position.set(8,-4.05,6.4);scene.add(sign);
 root.traverse(o=>{if(o.name.startsWith('Elevator car ')||o.name==='Elevator interior panel'||o.name.startsWith('Elevator floor button')||o.name==='Elevator handrail')o.userData.moveWithCar=true});
 for(const o of [...root.children])if(o.userData.moveWithCar)car.attach(o);
 for(const y of [-8,0,8])for(const side of ['left','right']){const o=root.getObjectByName(`Elevator ${side} door ${y.toFixed(1)}`);if(o)o.position.y=y+1.75}
 installControls({root,car,register:addAction,call:y=>{if(ride||Math.abs(level-y)>.1)return;car.position.y=y;liftWasOccupied=false;liftCloseDelay=null;setLiftDoors(true);status('电梯门正在打开，请进入轿厢，再点击内侧墙上的 1 / 2 / 3。')},select:selectFloor,ring:()=>actions.door(doors.find(d=>d.suite)),bellLabel:()=>actions.doorLabel(doors.find(d=>d.suite))});
 $('#floors').replaceChildren();$('#floors').hidden=true;
 hero=person('player');
 const heroBounds=new T.Box3().setFromObject(hero);
 const heroScale=2.25/(heroBounds.max.y-heroBounds.min.y);
 hero.scale.multiplyScalar(heroScale);
 for(const part of hero.children)part.position.y-=heroBounds.min.y;
 hero.rotation.set(0,0,0);scene.add(hero);hero.visible=third;window.__building.avatar=hero;
 for(const [label,x,y,z] of [['Mark',-1,8,.1],['LeCun',1,8,.1],['Schroepfer',3,8,.1],['LeCun',8,-8,-3.72],['Mark',9.5,-8,-2.5],['宴会来宾',-3,-8,1],['研究员',2,-8,1]]){const npc=person(label);npc.position.set(x,y,z);npc.userData.label=label;scene.add(npc);if(y===-8&&root.getObjectByName('Ballroom stage'))groundActorOnStage(npc,root.getObjectByName('Ballroom stage'));npcs.push(npc);addAction(npc,'与 '+label+' 交谈',()=>y===8?suiteTalk(npc):partyTalk(npc),2.5)}
 status('你在二楼公寓。走到书桌旁接听电话。');root.updateMatrixWorld(true);refreshBounds();
 const suiteSeats=interactions.filter(a=>a.object.userData.seat?.fixed&&a.object.userData.seat.floor===8).map(a=>a.object);
 for(const [i,label] of ['LeCun','Schroepfer'].entries()){const npc=npcs.find(n=>n.userData.label===label&&n.position.y===8),seat=suiteSeats[i*2]||suiteSeats[i];if(npc&&seat){const p=seat.getWorldPosition(new T.Vector3());npc.position.set(p.x,8+seat.userData.seat.height-1.00,p.z);npc.rotation.y=seat.userData.seat.yaw;npc.userData.rig.seatHeight=seat.userData.seat.height;seatedPose(npc,true);seat.userData.seat.occupied=label;npc.userData.sitting=true}}
 for(const actor of [hero,...npcs]){
  skinUpdates.push([actor,attachAvatar(actor,avatarModel)]);
  const tones={Mark:0x8ea1aa,LeCun:0x71847a,Schroepfer:0xae987b,'研究员':0xa9abc2,'宴会来宾':0xbf9a91};
  actor.traverse(o=>{
   if(!o.isSkinnedMesh)return;
   o.castShadow=true;
   if(tones[actor.userData.label]&&o.name==='Object_21'){
    o.material=o.material.clone();o.material.color.multiply(new T.Color(tones[actor.userData.label]));
   }
  });
 }
 guestRooms=installGuestRooms(root);
 const anchorFor=room=>{
   const anchor=new T.Group();
   anchor.position.copy(room.doorway);
   anchor.position.z+=1.05;
   scene.add(anchor);
   return anchor;
 };
 guestEncounters=createGuestEncounters({
   rooms:guestRooms,hero,avatarSource:avatarModel,
   onCue:(cue,event)=>{
     if(cue==='song-error')status('录音未能播放，请再敲一次 207 房门。');
     if(cue==='cash'){
       const lines={100:"Here's a hundred. Please let me get some sleep.",200:"Two hundred. Please, no more knocking.",400:"Four hundred. I really need some quiet."};
       voice.say('Hotel guest',lines[event.amount]);
     }
   },
   singerAnchor:anchorFor(guestRooms.drunk),ceoAnchor:anchorFor(guestRooms.ceo),
 });
 for(const [key,kind,number] of [['drunk','sing','207'],['ceo','knock','307']]){
   const room=guestRooms[key];
   addAction(room.door,'敲 '+number+' 房门',()=>{
     if(inCutscene()||ride||seated||Math.abs(pos.y-room.doorway.y)>.5 ||
        pos.distanceTo(room.doorway)>2.35||pos.z>room.doorway.z+.15)return;
     closeDialog();keys.clear();drag=null;
     yaw=facingYaw=Math.atan2(pos.x-room.doorway.x,pos.z-room.doorway.z-1);
     pitch=-.055;
     guestEncounters.start(kind);
   },2.05);
 }
 const stage=root.getObjectByName('Ballroom stage');
 for(const npc of npcs)if(stage&&npc.position.y<0){
  if(['Mark','LeCun'].includes(npc.userData.label))npc.rotation.y=Math.PI;
  npc.updateMatrixWorld(true);
  npc.traverse(mesh=>{if(mesh.isSkinnedMesh)mesh.computeBoundingBox()});
  groundActorOnStage(npc,stage);
 }
 finishCorridors(root,car);
 finishArchitecture(root);
 refineFurnishings(root);
 updateRoomLight=lightRooms(root,renderer);
 roomControls=installRoomControls({root,register:addAction,status});
 refreshBounds();
 state.ready=true;
}
function refreshBounds(){for(let i=solids.length-1;i>=0;i--){let attached=false;for(let p=solids[i];p;p=p.parent)if(p===scene)attached=true;if(!attached)solids.splice(i,1)}scene.traverse(o=>{if(!o.isMesh)return;for(let p=o;p;p=p.parent)if(p===hero||p.userData.collidable===false)return;registerSolid(o)});for(const mesh of solids){mesh.updateWorldMatrix(true,false);mesh.userData.collisionBox=new T.Box3().setFromObject(mesh);mesh.userData.collisionMatrix=mesh.matrixWorld.clone()}}
if(new URLSearchParams(location.search).has('test'))window.__building.walk=(dx,dz)=>move(dx,dz);
if(new URLSearchParams(location.search).has('test'))window.__building.blockers=(x,y,z)=>walkBlockers(new T.Vector3(x,y,z),solids);
if(new URLSearchParams(location.search).has('test'))window.__building.test={place:(x,y,z)=>{pos.set(x,y,z);level=y},act:name=>{interactions.find(a=>a.object.name===name).fn();refreshBounds()},blocked:(x,y,z)=>collides(new T.Vector3(x,y,z)),refresh:refreshBounds};
function setLiftDoors(open){elevatorOpen=open;liftDoorTarget=open?1:0;}
function inCar(){return Math.abs(pos.x)<1.28&&pos.z>9.7&&pos.z<12.3}
function selectFloor(target){if(!inCar()||ride||seated||domestic?.busy()||actions?.busy())return;if(pos.z<10.05){status('请再往电梯里面走一点，离开门口后再选择楼层。');return}if(target===level){setLiftDoors(true);status('已经在这一层，电梯门正在打开。');return}liftCloseDelay=null;setLiftDoors(false);ride={from:level,to:target,t:0,phase:'closing'};closeDialog();keys.clear();status('正在关门，随后前往 '+(target===-8?1:target===0?2:3)+' 楼。')}
function updateLiftDoors(dt){
 const atDoor=Math.abs(pos.x)<1.5&&Math.abs(pos.z-9.58)<.48;
 if(!ride&&elevatorOpen){if(inCar()){liftWasOccupied=true;liftCloseDelay=null}else if(liftWasOccupied&&pos.z<9.1){liftCloseDelay??=1.2;liftCloseDelay-=dt;if(liftCloseDelay<=0){setLiftDoors(false);liftWasOccupied=false;liftCloseDelay=null}}}
 if(!ride&&atDoor&&liftDoorTarget===0&&liftDoorFraction>0)setLiftDoors(true);
 liftDoorFraction=T.MathUtils.clamp(liftDoorFraction+Math.sign(liftDoorTarget-liftDoorFraction)*Math.min(dt*1.5,Math.abs(liftDoorTarget-liftDoorFraction)),0,1);
 for(const y of [-8,0,8])for(const side of ['left','right']){const o=model.getObjectByName(`Elevator ${side} door ${y.toFixed(1)}`);if(o){o.position.x=(side==='left'?-1:1)*(.75+(y===level?liftDoorFraction:0)*1.35);o.updateWorldMatrix(true,false)}}
}
function collides(p){return walkBlockers(p,solids,true).length>0}
function move(dx,dz){if((dx===0&&dz===0)||domestic?.busy())return;const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.08);if(steps>1){for(let i=0;i<steps;i++)move(dx/steps,dz/steps);return}const before=pos.clone();const q=pos.clone();q.x+=dx;if(!collides(q))pos.x=q.x;q.copy(pos);q.z+=dz;if(!collides(q))pos.z=q.z;const guestBay=level!==-8&&pos.x>1.65&&pos.z>8.7;const width=level===-8?11.7:guestBay?8.7:7.7;pos.x=T.MathUtils.clamp(pos.x,-width,width);pos.z=T.MathUtils.clamp(pos.z,level===-8?-5.7:-3.7,guestBay?13.4:12.2);const travelled=pos.clone().sub(before);if(travelled.lengthSq()>1e-8){facingYaw=Math.atan2(-travelled.x,-travelled.z);if(!ride&&!seated&&!actions?.busy()&&!domestic?.busy())domestic?.step(before,pos)}}
function toggle(){if(inCutscene())return;third=!third;if(hero)hero.visible=third}$('#view').onclick=toggle;
let nearbyDoor=null;const reverseDoorButton=document.createElement('button');reverseDoorButton.id='reverse-door';reverseDoorButton.hidden=true;reverseDoorButton.onclick=()=>{if(nearbyDoor)actions.reverseDoor(nearbyDoor)};document.querySelector('footer').append(reverseDoorButton);
const bookButton=document.createElement('button');bookButton.textContent='放回书（G）';bookButton.hidden=true;bookButton.onclick=()=>domestic?.putBack();document.querySelector('footer').append(bookButton);
const snackButton=document.createElement('button');snackButton.hidden=true;snackButton.onclick=()=>plates.eat();document.querySelector('footer').append(snackButton);
const plateButton=document.createElement('button');plateButton.id='handle-plate';plateButton.hidden=true;
plateButton.onclick=()=>{if(!inCutscene()&&!game.active())plates?.placeNearby()};
document.querySelector('footer').append(plateButton);
const chairButton=document.createElement('button');chairButton.textContent='挪动椅子（F）';chairButton.hidden=true;document.querySelector('footer').append(chairButton);chairButton.onclick=()=>actions?.moveChair(near?.object);
function sit(chair){if(domestic?.blockingHands()||domestic?.busy()||seated||ride||actions?.busy()||actions?.holding())return;const seat=chair.userData.seat;if(seat.occupied){status(seat.occupied+' 正坐在这里，请选择空位。');return}const at=chair.getWorldPosition(new T.Vector3());seated={chair,returnPos:pos.clone(),yaw:seat.yaw,height:seat.height};pos.set(at.x,seat.floor,at.z);facingYaw=seat.yaw;if(!third)yaw=seat.yaw;keys.clear();hero.userData.rig.seatHeight=seat.height;seatedPose(hero,true);status('已坐下，按 E 起身。');}
function stand(){if(!seated)return;const candidates=[seated.returnPos];for(let i=0;i<16;i++){const angle=i*Math.PI/8;candidates.push(new T.Vector3(pos.x+Math.sin(angle)*1.15,pos.y,pos.z+Math.cos(angle)*1.15))}const free=candidates.find(p=>!collides(p));if(!free){status('椅子周围没有足够的起身空间。');return}pos.copy(free);seated=null;seatedPose(hero,false);status('已起身。');}
function interact(){if(inCutscene()||actions?.busy()||domestic?.busy())return;if(domestic?.blockingHands()){domestic.interact();return}if(actions?.holding()){actions.eat();return}if(seated){stand();return}if(near&&!ride){near.fn();refreshBounds()}}$('#interact').onclick=interact;
addEventListener('keydown',e=>{if(inCutscene()||game.active()||/INPUT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();if('wasd'.includes(k))keys.add(k);if(!e.repeat&&k==='r'&&$('#dialog').hidden)plates?.placeNearby();if(!e.repeat&&k==='q')plates?.eat();if(!e.repeat&&k==='c')toggle();if(!e.repeat&&k==='e')interact();if(!e.repeat&&k==='f'&&!domestic?.holding()&&!domestic?.busy())actions?.moveChair(near?.object);if(!e.repeat&&k==='g')domestic?.putBack()});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>{keys.clear();drag=null});
renderer.domElement.addEventListener('pointerdown',e=>{if(watchingFilm)return;drag=[e.clientX,e.clientY];renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener('pointerup',()=>drag=null);renderer.domElement.addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag[0])*.004;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag[1])*.004,-1.1,1.1);drag=[e.clientX,e.clientY]});
let clickStart=null;
renderer.domElement.addEventListener('pointerdown',e=>{clickStart=[e.clientX,e.clientY]});
renderer.domElement.addEventListener('pointerup',e=>{
 if(inCutscene()||game.active()||!clickStart||Math.hypot(e.clientX-clickStart[0],e.clientY-clickStart[1])>6||ride||actions?.busy()||domestic?.busy())return;
 const b=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera);
 const hits=ray.intersectObjects(scene.children,true);const hit=hits.find(h=>{let o=h.object;while(o){if(!o.visible||o===hero||o.userData.collidable===false)return false;o=o.parent}return true});if(!hit)return;
 if(domestic?.holding()&&domestic.place(hit))return;
 if(actions?.holding()&&actions.place(hit))return;
 if(Math.hypot(hit.point.x-pos.x,hit.point.z-pos.z)>3.6 || Math.abs(hit.point.y-pos.y)>3.8)return;
 let action=null,o=hit.object;while(o&&!action){action=interactions.find(a=>a.object===o);o=o.parent}
 if(action?.object.userData.plated){
  const plate=action.object.parent;
  action=interactions.find(a=>a.object===plate);
 }
 const name=hit.object.name;
 if(!action&&/^(Laptop|Keyboard|Keycap|Mouse)/.test(name))action=interactions.find(a=>a.object.name==='Laptop screen');
 if(!action&&name.startsWith('Phone '))action=interactions.find(a=>a.object.name==='Phone base');
 if(!action&&/^(Sofa|Seat cushion|Back cushion|Penthouse (sofa|cushion|arm))/.test(name)){const suite=name.startsWith('Penthouse');action=interactions.filter(a=>a.object.userData.seat?.fixed&&a.object.userData.seat.floor===(suite?8:0)).sort((a,b)=>a.object.position.distanceToSquared(hit.point)-b.object.position.distanceToSquared(hit.point))[0]}
 if(plates?.state.carrying&&(!action||name==='Dessert damask linen top')&&plates.put(hit))return;
 if(!action&&/^Dessert/.test(name))action=interactions.find(a=>a.object.name==='Dessert station body');
 if(!action&&/^(Bookcase|Book spine)/.test(name))action=interactions.filter(a=>/^Book \d+$/.test(a.object.name)).sort((a,b)=>a.object.getWorldPosition(new T.Vector3()).distanceToSquared(hit.point)-b.object.getWorldPosition(new T.Vector3()).distanceToSquared(hit.point))[0];
 if(action){if(seated&&!action.object.userData.servings){stand();return}if(actions?.holding()){status('按 E 吃甜点，或点击附近空桌面放下。');return}action.fn();refreshBounds()}
});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
new GLTFLoader().load('./assets/hotel_spaces_interactive.glb',g=>{g.scene.traverse(o=>{const i=g.parser.associations.get(o)?.nodes;if(i!==undefined)o.name=g.parser.json.nodes[i].name||o.name});setup(g.scene).catch(error=>{status('场景加载失败：'+error.message);console.error(error)})},undefined,e=>{status('模型加载失败，请查看控制台');console.error(e)});
const clock=new T.Clock(),cameraRay=new T.Raycaster();
renderer.setAnimationLoop(()=>{const elapsed=Math.min(clock.getDelta(),.5),dt=Math.min(elapsed,.05);if(watchingFilm)return;const previous=pos.clone();if(state.ready){if(guestEncounters.active)guestEncounters.update();for(const room of Object.values(guestRooms))room.update(elapsed,pos);game.update(performance.now());updateLiftDoors(elapsed);if(ride){if(ride.phase==='closing'&&liftDoorFraction===0)ride.phase='travel';if(ride.phase==='travel')ride.t+=elapsed;const a=Math.min(ride.t/3,1);pos.y=car.position.y=T.MathUtils.lerp(ride.from,ride.to,a*a*(3-2*a));if(a===1){level=ride.to;ride=null;liftWasOccupied=true;setLiftDoors(true);status(level===-8?'已到一楼：先走出电梯，沿走廊向右，到「宴会厅」标牌下按 E 或点击门，再向内走。':'已到达。请走出电梯，经过走廊进入房间。')}}else if(!inCutscene()&&!game.active()&&!seated&&!actions?.busy()&&!domestic?.busy()){let f=Number(keys.has('w'))-Number(keys.has('s')),s=Number(keys.has('d'))-Number(keys.has('a'));const l=Math.hypot(f,s)||1;f*=2.2*dt/l;s*=2.2*dt/l;move(-Math.sin(yaw)*f+Math.cos(yaw)*s,-Math.cos(yaw)*f-Math.sin(yaw)*s)}
 hero.position.copy(pos);hero.userData.sitOffset=T.MathUtils.damp(hero.userData.sitOffset||0,seated?seated.height-1.00:0,12,dt);hero.position.y+=hero.userData.sitOffset;const targetYaw=domestic?.pickupYaw()??(seated?seated.yaw:(third?facingYaw:yaw));hero.rotation.y+=(T.MathUtils.euclideanModulo(targetYaw-hero.rotation.y+Math.PI,Math.PI*2)-Math.PI)*(1-Math.exp(-14*dt));const eye=pos.clone().add(new T.Vector3(0,seated?1.43+seated.height-.66:1.98-(domestic?.viewPose()?.eyeDrop||0),0)),direction=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));camera.position.copy(eye);if(third){const offset=direction.clone().multiplyScalar(-3);offset.y+=.5;cameraRay.set(eye,offset.clone().normalize());const hit=cameraRay.intersectObjects(solids,false).find(h=>{if(h.distance<=.05)return false;for(let p=h.object;p;p=p.parent)if(!p.visible||p.userData.collidable===false)return false;return true});camera.position.add(offset.setLength(Math.min(offset.length(),hit?Math.max(.1,hit.distance-.15):4)));camera.lookAt(eye.clone().add(direction))}else camera.lookAt(eye.clone().add(direction));if(!third)camera.rotateZ(domestic?.viewPose()?.roll||0);hero.visible=third&&camera.position.distanceTo(eye)>.7;
 plateButton.hidden=inCutscene()||!$('#dialog').hidden||ride||(!plates.state.carrying&&!plates.nearestDish());
 const plateLabel=plates.state.carrying?'放下餐盘（R）':'端起餐盘（R）';
 if(plateButton.textContent!==plateLabel)plateButton.textContent=plateLabel;
 plateButton.disabled=plates.state.eating;
 snackButton.hidden=!plates.state.carrying;snackButton.textContent='吃盘中茶歇（Q） · '+plates.state.portions+' 份';snackButton.disabled=!plates.state.portions||plates.state.eating;near=null;let best=Infinity;for(const action of interactions){if(plates.state.carrying&&(action.object.userData.servings||plates.heldPart(action.object)))continue;const p=actionPoint(action);const dist=Math.hypot(p.x-pos.x,p.z-pos.z);if(Math.abs(p.y-eye.y)<2.5&&dist<action.range&&dist<best){near=action;best=dist}}$('#interact').textContent=domestic?.blockingHands()?domestic.label():actions?.holding()?'吃掉甜点（E）':seated?'起身（E）':near?actionLabel(near)+'（E）':domestic?.hasBook()?domestic.label():'靠近电话、门、按钮或人物';$('#interact').disabled=inCutscene()||(!near&&!seated&&!actions?.holding()&&!domestic?.holding())||!!ride||actions?.busy()||domestic?.busy();$('#floors').hidden=true;nearbyDoor=doors.find(d=>d.hinge===near?.object||(d.mate&&d.mate===near?.object)||(d.suite&&near?.object.name==='Penthouse doorbell'));reverseDoorButton.hidden=!nearbyDoor||!Number.isFinite(nearbyDoor.blockedTarget)||Math.abs(nearbyDoor.hinge.rotation.y)<.01;reverseDoorButton.textContent=nearbyDoor?.blockedTarget===0?'改为开门':'关门';reverseDoorButton.disabled=actions?.busy();bookButton.hidden=!domestic?.canReturnBook();bookButton.textContent='归还书架（G）';chairButton.hidden=!near?.object.userData.seat||!!near?.object.userData.seat.fixed||!!seated;chairButton.disabled=actions?.busy()||domestic?.busy()||domestic?.holding();
 if(speaking){const p=speaking.position.clone().add(new T.Vector3(0,2.3,0)).project(camera);$('#bubble').style.left=(p.x+1)*innerWidth/2+'px';$('#bubble').style.top=(1-p.y)*innerHeight/2+'px';$('#bubble').hidden=p.z>1}
 beginMotion(hero,dt,Math.hypot(pos.x-previous.x,pos.z-previous.z),performance.now()/1000);for(const npc of npcs)beginMotion(npc,dt,0,performance.now()/1000);
 animationEffects.update(performance.now()/1000,answered||inCutscene(),level,(voice.active()||!voice.enabled())?speaking:null,npcs);actions?.update(dt);plates.update(elapsed);domestic?.update(dt);finishMotion(hero,dt);for(const npc of npcs)finishMotion(npc,dt);actions?.syncHeld();domestic?.syncHeld();plates.sync();for(const [actor,sync] of skinUpdates){if(actor!==hero)actor.visible=Math.abs(actor.position.y-pos.y)<4;if(actor.visible)sync();}updateRoomLight(pos.y,performance.now());roomControls.update(pos,elapsed);
 }renderer.render(scene,camera)});
