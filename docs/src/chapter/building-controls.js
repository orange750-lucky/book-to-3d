import * as T from '../../vendor/three/three.module.js';

function label(text,width=.22,height=.22){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
 const c=canvas.getContext('2d');c.fillStyle='#15242b';c.fillRect(0,0,256,256);c.fillStyle='#fff';c.font='bold 150px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,128,135);
 return new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),side:T.DoubleSide}));
}
export function installControls({root,car,register,call,select,ring,bellLabel=()=>'按套房门铃'}){
 const metal=new T.MeshStandardMaterial({color:0x8c989f,metalness:.65,roughness:.35});
 const wall=new T.MeshStandardMaterial({color:0xddd7c9,roughness:.85});
 const dark=new T.MeshStandardMaterial({color:0x243137});
 function box(parent,name,xyz,size,mat){const m=new T.Mesh(new T.BoxGeometry(...size),mat);m.name=name;m.position.set(...xyz);parent.add(m);return m}
 for(const y of [-8,0,8]){
  root.getObjectByName('Exterior call button '+y.toFixed(1))?.removeFromParent();
  // Full-height jamb meets the shaft side, so the button is physically wall-mounted.
  box(root,'Elevator call wall '+y,[ -1.94,y+1.8,9.6],[.88,3.6,.28],wall);
  const plate=box(root,'Exterior call button '+y.toFixed(1),[-1.95,y+1.42,9.435],[.25,.43,.05],metal);
  const key=label('↑',.16,.18);key.position.set(0,0,-.028);key.rotation.y=Math.PI;plate.add(key);
  register(plate,'呼叫电梯 / 开门',()=>call(y),2.8);
 }
 for(const name of ['Elevator interior panel','Elevator floor button 1','Elevator floor button 2','Elevator floor button 3'])car.getObjectByName(name)?.removeFromParent();
 for(const x of [-1.39,1.39])box(car,'Elevator car side wall '+x,[x,1.72,11],[.08,3.44,2.72],metal);
 box(car,'Elevator interior panel',[1.33,1.7,10.75],[.04,1.05,.38],dark);
 const buttons=[];
 for(const [number,y]of [[3,8],[2,0],[1,-8]]){
  const button=box(car,'Elevator floor button '+number,[1.29,1.4+(number-1)*.30,10.75],[.04,.27,.27],metal);
  const numberLabel=label(String(number));numberLabel.position.x=-.023;numberLabel.rotation.y=-Math.PI/2;button.add(numberLabel);
  register(button,`前往 ${number} 楼：${number===1?'宴会厅':number===2?'公寓':'套房'}`,()=>select(y),2.6);buttons.push(button);
 }
 // Front wall ends at z=4.08. Plate back sits flush on that corridor-facing surface.
 const bell=box(root,'Penthouse doorbell',[1.72,9.43,4.115],[.22,.40,.07],metal);
 const bellKey=label('●',.15,.15);bellKey.position.z=.038;bell.add(bellKey);
 const indicator=box(bell,'Doorbell indicator',[0,.13,.043],[.10,.025,.012],new T.MeshStandardMaterial({color:0x72d8b1,emissive:0x225536}));
 register(bell,bellLabel,ring,2.4);
 return {bell,buttons,indicator};
}

export function groundActorOnStage(actor,stage){
 const surface=new T.Box3().setFromObject(stage),body=new T.Box3().setFromObject(actor);
 if(actor.position.x>=surface.min.x&&actor.position.x<=surface.max.x&&actor.position.z>=surface.min.z&&actor.position.z<=surface.max.z){actor.position.y+=surface.max.y-body.min.y;actor.updateMatrixWorld(true);return true}return false;
}
