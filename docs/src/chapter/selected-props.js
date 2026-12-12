import {RoomEnvironment} from '../../vendor/three/examples/jsm/environments/RoomEnvironment.js';
import * as T from '../../vendor/three/three.module.js';
import {GLTFLoader} from '../../vendor/three/examples/jsm/loaders/GLTFLoader.js';

// Real, locally hosted CC0 assets. See assets/polyhaven/manifest.json.
const bounds=o=>{o.updateWorldMatrix(true,true);return new T.Box3().setFromObject(o)};
function grounded(source,name,height){
 const group=new T.Group();group.name=name;
 group.add(source.clone(true));
 let box=bounds(group);
 group.scale.setScalar(height/(box.max.y-box.min.y));
 box=bounds(group);const center=box.getCenter(new T.Vector3());
 const wrap=new T.Group();wrap.name=name;
 group.position.set(-center.x,-box.min.y,-center.z);wrap.add(group);
 wrap.userData.selectedProp=true;return wrap;
}
function place(root,source,name,height,x,y,z){
 const object=grounded(source,name,height);object.position.set(x,y,z);root.add(object);return object;
}
function teaService(source){
 const group=new T.Group();group.name='Selected floral tea service';
 const add=(name,x,z)=>{
  const o=source.getObjectByName('tea_set_01_'+name).clone(true);
  o.position.x=x;o.position.z=z;group.add(o);return o;
 };
 add('teapot_01',-.22,-.1);add('teapot_01_lid',-.22,-.1);
 add('sugar_cup_01',.08,-.14);add('sugar_cup_01_lid',.08,-.14);
 for(const [suffix,x] of [['01',-.12],['02',.18]]){
  const saucer=add('saucer_circular_'+(suffix==='01'?'03':'04'),x,.15);
  const cup=add('cup_small_'+suffix,x,.15);
  cup.geometry.computeBoundingBox();
  cup.position.y=bounds(saucer).max.y-cup.geometry.boundingBox.min.y;
 }
 return group;
}
export async function installSelectedProps(root,renderer){
 const report={installed:[],errors:[],chair:'Awaiting user download: Sketchfab Modern Upholstered Dining Chair',tables:'unchanged',sofas:'unchanged'};
 const ids=['Chandelier_01','brass_goblets','tea_set_01'];
 const loaded=await Promise.allSettled(ids.map(id=>new GLTFLoader().loadAsync(`./assets/polyhaven/${id}/${id}_1k.gltf`)));
 // One indoor probe supplies reflected windows to polished wood, metals and glass.
 const environment=new RoomEnvironment(), generator=new T.PMREMGenerator(renderer);
 const reflection=generator.fromScene(environment,.035,.1,100,{size:64});
 root.parent.environment=reflection.texture;
 root.parent.environmentIntensity=.38;
 generator.dispose();environment.dispose();
 for(let i=0;i<loaded.length;i++){
  if(loaded[i].status==='rejected'){report.errors.push(ids[i]+': '+loaded[i].reason.message);continue}
  const source=loaded[i].value.scene;
  source.traverse(o=>{if(o.isMesh)for(const material of Array.isArray(o.material)?o.material:[o.material]){material.envMap=reflection.texture;material.envMapIntensity=.8;}});
  if(i===0){
   const old=[];root.traverse(o=>{if(o.name==='Ballroom chandelier'||o.name==='Ballroom light'||o.name.startsWith('Chandelier arm '))old.push(o)});
   const lamp=place(root,source,'Selected C1 ballroom chandelier',1.6,0,-4.55,0);
   // Top of the original ceiling attachment is -2.95; the imported lamp hangs below it.
   lamp.userData.ceilingY=-2.95;
   old.forEach(o=>o.removeFromParent());report.installed.push({id:ids[i],count:1});
  }
  if(i===1){
   const old=[];root.traverse(o=>{if(/^Ballroom glass /.test(o.name))old.push(o)});
   old.forEach((o,index)=>{
    const b=bounds(o),p=b.getCenter(new T.Vector3()),number=o.name.match(/glass (\d+)/)[1];
    const table=root.getObjectByName('Table cloth '+number)||root.getObjectByName('Banquet table '+number);
    const surface=bounds(table).max.y;
    // Old glasses were above the plate centres. Put each goblet beside its plate instead.
    place(root,source.getObjectByName('brass_goblet_0'+(index%3+1)),
     'Selected brass goblet '+index,.24,p.x+.29,surface+.002,p.z);
    o.removeFromParent();
   });report.installed.push({id:ids[i],count:old.length});
  }
  if(i===2){
   const table=root.getObjectByName('Penthouse coffee table');
   if(table){const b=bounds(table),p=b.getCenter(new T.Vector3());
    place(root,teaService(source),'Selected floral tea service',.23,p.x,b.max.y+.002,p.z);
    report.installed.push({id:ids[i],count:1});
   }
  }
 }
 root.updateMatrixWorld(true);return report;
}
