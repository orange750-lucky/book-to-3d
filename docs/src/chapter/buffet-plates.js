import * as T from '../../vendor/three/three.module.js';
import {handPosition,poseArm,reachHand} from './character-rig.js';
import {propPlacement,supportKind} from './place-props.js';

export function buffetPlates({root,scene,pos,cake,hero,status,register,refresh,available,onEaten}) {
  const placement=propPlacement({scene,pos,status,refresh});
  const pockets=[[0,-.062],[-.055,.037],[.055,.037]];
  const settings=[], dishes=[];
  const at=new T.Vector3();
  let carrying=null,bite=null;
  const state={carrying:false,portions:0,eating:false};
  function syncState(){
    state.carrying=!!carrying;
    state.portions=carrying?.userData.servings.length||0;
    state.eating=!!bite;
  }
  function pick(plate){
    if(carrying||bite||placement.falling(plate)||!available())return;
    plate.userData.lastRest=plate.getWorldPosition(new T.Vector3());
    if(plate===cake.platter)plate.attach(cake.spoon);
    carrying=plate;scene.attach(plate);plate.userData.collidable=false;
    plate.userData.interactionPoint=new T.Vector3(0,Infinity,0);
    syncState();if(plate===cake.platter&&cake.remaining()){status('蛋糕和托盘一起端好了，点击空桌面或按 R 放下。');return}status('端好了。去甜品台点击茶歇装盘，点击桌面放下，或按 R 放到附近空位。');
  }
  for(const dish of root.children.filter(o=>/^(Plate \d+ |Suite place plate )/.test(o.name))){
    const plate=new T.Group();plate.name=dish.name;dish.name='Porcelain plate';
    plate.position.copy(dish.position);root.add(plate);plate.attach(dish);
    plate.userData.servings=[];dishes.push(plate);settings.push(plate.getWorldPosition(new T.Vector3()));
    register(plate,'端起餐盘',()=>pick(plate),1.6);
  }
  cake.platter.userData.servings=[];
  dishes.push(cake.platter);settings.push(cake.platter.getWorldPosition(new T.Vector3()));
  register(cake.platter,'端起蛋糕托盘',()=>pick(cake.platter),1.75);
  function serve(requested){
    if(!carrying||bite)return;
    if(carrying===cake.platter&&cake.remaining()){status('这个托盘上还有整只蛋糕，先把它放下，再用勺子舀。');return}
    const list=carrying.userData.servings;
    if(list.length>=pockets.length){status('盘中已有三份茶歇。按 Q 吃一份，就能再装。');return}
    let food=requested;
    if(!food){
      const items=[];
      root.traverseVisible(o=>{if(/^Dessert \d+ \d+$/.test(o.name)&&!o.userData.plated)items.push(o)});
      const v=new T.Vector3();items.sort((a,b)=>a.getWorldPosition(v).distanceToSquared(pos)-b.getWorldPosition(v).distanceToSquared(pos));
      food=items[0];
    }
    if(!food?.parent||!food.visible||food.userData.plated){status('这份已经被取走了。');return}
    const size=new T.Box3().setFromObject(food).getSize(new T.Vector3());
    const scale=food.getWorldScale(new T.Vector3()).multiplyScalar(Math.min(1,.091/Math.max(size.x,size.z)));
    carrying.add(food);food.scale.copy(scale);food.quaternion.identity();
    const [x,z]=pockets[list.length];food.position.set(x,0,z);
    carrying.updateWorldMatrix(true,true);
    const origin=carrying.getWorldPosition(new T.Vector3());
    const box=new T.Box3().setFromObject(food);
    food.position.y+=origin.y+.014-box.min.y;
    food.userData.plated=true;food.userData.interactionPoint=new T.Vector3(0,Infinity,0);
    list.push(food);syncState();status('已装盘。按 Q 吃一份，也可以端着盘子去找座位。');
  }
  function eat(){
    if(!carrying||bite||!available())return;
    const food=carrying.userData.servings.pop();
    if(!food){status('盘子还是空的。去甜品台点一份茶歇吧。');return}
    const start=food.position.clone();
    scene.attach(food);food.userData.collidable=false;
    bite={food,time:0,start,scale:food.scale.clone()};syncState();
  }
  function update(dt){
    placement.update(dt);
    if(!carrying)return;
    const actor=hero();poseArm(actor,'left',.54,1.03,-.12);
    if(carrying===cake.platter)poseArm(actor,'right',.54,1.03,.12);
    if(bite){bite.time+=dt;poseArm(actor,'right',.7,1.13)}
  }
  function sync(){
    if(!carrying)return;
    const actor=hero();carrying.rotation.set(0,actor.rotation.y,0);
    carrying.position.copy(handPosition(actor,'left')).add(new T.Vector3(.045,.035,-.065).applyQuaternion(carrying.quaternion));
    if(carrying===cake.platter){
      carrying.position.lerp(handPosition(actor,'right'),.5);
      carrying.position.add(new T.Vector3(0,.025,-.20).applyQuaternion(carrying.quaternion));
    }
    if(!bite)return;
    const t=Math.min(bite.time/1.05,1);
    const mouth=actor.getObjectByName('mouth'),end=mouth.getWorldPosition(new T.Vector3());
    bite.food.position.lerpVectors(carrying.localToWorld(bite.start.clone()),end,T.MathUtils.smoothstep(t,0,.75));
    bite.food.position.y+=Math.sin(Math.PI*Math.min(t/.75,1))*.09;
    reachHand(actor,bite.food.position);mouth.scale.y=1+2*Math.sin(Math.PI*T.MathUtils.smoothstep(t,.62,1));
    bite.food.scale.copy(bite.scale).multiplyScalar(1-T.MathUtils.smoothstep(t,.72,1));
    if(t===1){bite.food.visible=false;bite.food.removeFromParent();bite=null;mouth.scale.y=1;onEaten();syncState()}
  }
  function put(hit){
    if(!carrying||bite||!available())return false;
    const kind=supportKind(hit.object);
    if(kind!=='surface'&&kind!=='floor')return false;
    const plate=carrying;
    function rest(){
      root.attach(plate);
      if(plate===cake.platter){scene.attach(cake.spoon);cake.home.copy(cake.spoon.position)}
      delete plate.userData.interactionPoint;
    }
    if(!placement.release(plate,'plate',hit,rest))return false;
    carrying=null;
    if(kind==='surface')rest();
    syncState();refresh();
    status(kind==='floor'?'餐盘已落下，靠近后可以再捡起。':'餐盘已放在桌上，可以再端起来。');
    return true;
  }
  function nearestDish(){
    if(carrying||!available())return null;
    let nearest=null,limit=1.75;
    for(const dish of dishes){
      if(placement.falling(dish))continue;
      dish.getWorldPosition(at);
      const distance=Math.hypot(at.x-pos.x,at.z-pos.z);
      if(distance<limit&&Math.abs(at.y-pos.y)<1.8){nearest=dish;limit=distance}
    }
    return nearest;
  }
  function placeNearby(){
    if(!carrying){const near=nearestDish();if(near)pick(near);return}
    if(bite||!available())return;
    // Start with real place settings. Other tables can be used wherever enough
    // of the surface is clear, including when the guest is already seated.
    const candidates=[carrying.userData.lastRest,...settings].filter(p=>Math.abs(pos.y-p.y)<1.8);
    for(const distance of [.65,1.05,1.45]){
      for(let i=0;i<12;i++){
        const angle=hero().rotation.y+i*Math.PI/6;
        candidates.push(new T.Vector3(pos.x+Math.sin(angle)*distance,pos.y,pos.z+Math.cos(angle)*distance));
      }
    }
    const meshes=[];
    scene.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      for(let p=mesh;p;p=p.parent)if(p.userData.collidable===false||p.userData.rig)return;
      const box=mesh.userData.collisionBox;
      if(box&&(box.max.x<pos.x-2||box.min.x>pos.x+2||box.max.z<pos.z-2||box.min.z>pos.z+2||
        box.max.y<pos.y+.22||box.min.y>pos.y+1.7))return;
      meshes.push(mesh);
    });
    const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
    const reach=new T.Raycaster(),shoulder=pos.clone();shoulder.y+=1.35;
    for(const p of candidates){
      if(Math.hypot(p.x-pos.x,p.z-pos.z)>1.9)continue;
      ray.set(new T.Vector3(p.x,pos.y+1.8,p.z),down);ray.far=1.55;
      const hit=ray.intersectObjects(meshes,false)[0];
      if(!hit||supportKind(hit.object)!=='surface')continue;
      const end=hit.point.clone();end.y+=.12;
      const direction=end.sub(shoulder);
      reach.set(shoulder,direction.clone().normalize());reach.far=direction.length();
      if(reach.intersectObjects(meshes,false).some(h=>/wall|door leaf/i.test(h.object.name)))continue;
      if(put(hit))return;
    }
    status('附近没有空桌面。可以点脚边的空地放下，或端到另一张桌旁。');
  }
  function heldPart(object){
    return carrying===cake.platter&&(object===cake.group||object===cake.spoon);
  }
  return {state,serve,eat,update,sync,put,placeNearby,nearestDish,heldPart};
}
