import * as T from '../../vendor/three/three.module.js';

function turned(points,segments=48){
 return new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),segments);
}
function strawberry(){
 const fruit=new T.Group(),red=new T.MeshStandardMaterial({color:0xb82d3c,roughness:.39});
 const outline=[[0,0],[.011,.007],[.026,.026],[.035,.047],[.034,.057],[.028,.066],[.015,.072],[0,.07]];
 fruit.add(new T.Mesh(turned(outline,24),red));
 const seeds=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshStandardMaterial({color:0xf1bd79}),32);
 const pose=new T.Object3D();
 for(let i=0;i<32;i++){
  const y=.011+.052*(i+.5)/32,k=outline.findIndex(p=>p[1]>=y);
  const [r1,h1]=outline[k-1],[r2,h2]=outline[k];
  const r=T.MathUtils.lerp(r1,r2,(y-h1)/(h2-h1)),angle=i*2.4;
  pose.position.set(Math.sin(angle)*r,y,Math.cos(angle)*r);
  pose.rotation.set(0,angle,0);pose.scale.set(.0018,.003,.001);
  pose.updateMatrix();seeds.setMatrixAt(i,pose.matrix);
 }
 fruit.add(seeds);
 const form=new T.Shape();form.moveTo(0,0);form.quadraticCurveTo(-.007,.011,0,.026);form.quadraticCurveTo(.009,.012,0,0);
 const leaves=new T.InstancedMesh(new T.ShapeGeometry(form),new T.MeshStandardMaterial({color:0x506d3a,side:T.DoubleSide}),6);
 for(let i=0;i<6;i++){
  pose.position.set(0,.07,0);pose.scale.setScalar(1);
  pose.rotation.order='YXZ';pose.rotation.set(1.74,1.047*i,0);pose.updateMatrix();leaves.setMatrixAt(i,pose.matrix);
 }
 fruit.add(leaves);return fruit;
}
export function createCake(scene){
 const mat=(color,roughness=.65,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
 const cream=mat(0xfff0d5),sponge=mat(0xdca46c),jam=mat(0xb73f55),silver=mat(0xc4ced6,.25,.75),wood=mat(0x846448);
 const group=new T.Group();group.name='公寓大蛋糕';group.position.set(3.65,1.01,-2.6);scene.add(group);
 function mesh(parent,name,geometry,material,xyz){const o=new T.Mesh(geometry,material);o.name=name;o.position.set(...xyz);parent.add(o);return o}
 const table=new T.Group();table.name='公寓蛋糕桌';scene.add(table);
 mesh(table,'蛋糕桌面',new T.BoxGeometry(1.5,.10,1.05),wood,[3.7,.96,-2.6]);
 for(const x of [3.1,4.3])for(const z of [-3,-2.2])mesh(table,'蛋糕桌腿',new T.CylinderGeometry(.045,.04,.91,12),wood,[x,.455,z]);
 const platter=new T.Group();platter.name='公寓蛋糕托盘';platter.position.copy(group.position);scene.add(platter);platter.attach(group);
 mesh(platter,'蛋糕瓷盘',turned([[0,0],[.29,0],[.30,.006],[.385,.014],[.44,.032],[.447,.041],[.437,.047],[.39,.039],[.35,.035],[0,.035]]),cream,[0,0,0]);
 const rim=mesh(platter,'瓷盘金边',new T.TorusGeometry(.425,.009,8,64),silver,[0,.04,0]);rim.rotation.x=Math.PI/2;
 const berryModel=strawberry();
 const pieces=[];
 // Real removable volumes: each bite has sponge, jam and frosting, including cut faces.
 for(let ring=2;ring>=0;ring--)for(let i=0;i<12;i++){
  const inner=ring*.125,outer=(ring+1)*.125,a=i*Math.PI/6,b=(i+1)*Math.PI/6;
  const shape=new T.Shape();shape.moveTo(inner*Math.cos(a),inner*Math.sin(a));shape.lineTo(outer*Math.cos(a),outer*Math.sin(a));shape.absarc(0,0,outer,a,b,false);shape.lineTo(inner*Math.cos(b),inner*Math.sin(b));if(inner)shape.absarc(0,0,inner,b,a,true);else shape.lineTo(0,0);shape.closePath();
  const piece=new T.Group();piece.name=`蛋糕一口 ${pieces.length+1}`;group.add(piece);
  for(const [y,h,material]of [[.04,.11,sponge],[.15,.025,jam],[.175,.10,sponge],[.275,.04,cream]]){
   const geometry=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:8});geometry.rotateX(-Math.PI/2);
   mesh(piece,'蛋糕层',geometry,material,[0,y,0]);
  }
  const mid=(a+b)/2,r=(inner+outer)/2;
  piece.userData.scoop=new T.Vector3(r*Math.cos(mid),.31,-r*Math.sin(mid));
  if(ring===2&&i%2===0){const fruit=berryModel.clone();fruit.name='草莓';fruit.position.set(r*Math.cos(mid),.315,-r*Math.sin(mid));fruit.rotation.y=mid;piece.add(fruit);}
  pieces.push(piece);
 }
 const spoon=new T.Group();spoon.name='公寓蛋糕勺';scene.add(spoon);
 const bowl=mesh(spoon,'勺碗',new T.SphereGeometry(1,24,12,0,Math.PI*2,Math.PI/2,Math.PI/2),silver,[0,0,0]);bowl.scale.set(.055,.023,.08);
 const handle=mesh(spoon,'勺柄',new T.CapsuleGeometry(.014,.25,4,12),silver,[0,0,.19]);handle.rotation.x=Math.PI/2;handle.scale.z=.5;
 const bite=mesh(spoon,'勺子上的蛋糕',new T.SphereGeometry(1,16,10),sponge,[0,.02,0]);bite.scale.set(.04,.035,.05);bite.visible=false;
 spoon.position.set(4.034,1.077,-2.72);const home=spoon.position.clone();
 let taken=0;
 return {group,platter,spoon,bite,home,pieces,total:pieces.length,
  next:()=>pieces.find(p=>p.visible),
  take(piece){if(!piece?.visible)return false;piece.visible=false;taken++;return true},
  remaining:()=>pieces.length-taken,
  resetSpoon(){spoon.position.copy(home);spoon.rotation.set(0,0,0);spoon.userData.collidable=true;bite.visible=false}
 };
}

export function drinkTransform(home,mouth,yaw,t){
 const lift=T.MathUtils.smoothstep(t,0,.30)*(1-T.MathUtils.smoothstep(t,.72,1));
 // Positive local X tilt points the open +Y end towards the face (+Z), not the bottom.
 const tilt=.9*T.MathUtils.smoothstep(t,.30,.44)*(1-T.MathUtils.smoothstep(t,.60,.72));
 const quaternion=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),tilt));
 const lip=new T.Vector3(0,.24,.095).applyQuaternion(quaternion);
 const position=home.clone().lerp(mouth.clone().sub(lip),lift);
 return {position,quaternion};
}
