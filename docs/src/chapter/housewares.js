import * as T from '../../vendor/three/three.module.js';

function turned(profile){
  return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48);
}
function add(parent,name,geometry,material){
  const object=new T.Mesh(geometry,material);object.name=name;parent.add(object);return object;
}
function bend(points,r){
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0))),32,r,10,false);
}
export function makeHousewares(scene,water){
  const cup=new T.Group(),can=new T.Group();
  const glaze=new T.MeshPhysicalMaterial({color:0xa8c9c1,roughness:.24,clearcoat:.78,clearcoatRoughness:.14});
  const enamel=new T.MeshStandardMaterial({color:0x59776b,roughness:.3,metalness:.38,side:T.DoubleSide});
  const band=new T.MeshStandardMaterial({color:0xc4ab7a,metalness:.68,roughness:.31});
  cup.name='公寓水杯';can.name='公寓浇水壶';
  add(cup,'青瓷杯身',turned([[0,.008],[.047,.008],[.052,0],[.067,0],[.071,.007],[.071,.016],
    [.082,.026],[.09,.055],[.096,.105],[.101,.17],[.107,.23],[.107,.238],[.104,.24],[.101,.237],
    [.099,.223],[.094,.15],[.088,.08],[.079,.035],[.073,.024],[0,.024]]),glaze);
  add(cup,'施釉把耳',bend([[.096,.187],[.131,.195],[.158,.181],[.16,.15],[.149,.117],[.122,.09],[.089,.085]],.013),glaze);
  const surface=add(cup,'杯中水面',new T.CircleGeometry(.096,48),water);
  surface.rotation.x=-Math.PI/2;surface.position.y=.18;
  add(can,'搪瓷壶腹',turned([[0,.006],[.142,.006],[.15,0],[.164,.006],[.168,.018],[.165,.031],
    [.169,.05],[.181,.14],[.177,.227],[.16,.265],[.126,.285],[.096,.295],[.092,.302],
    [.081,.302],[.079,.296],[.083,.288],[.13,.27],[.154,.249],[.168,.218],[.171,.15],[.15,.024],[0,.02]]),enamel);
  add(can,'提梁',bend([[-.152,.092],[-.227,.14],[-.25,.23],[-.22,.308],[-.15,.33],[-.09,.297]],.018),enamel);
  // The rose is centred on the same outlet that the pouring pose tracks.
  const stem=add(can,'锥形壶嘴',turned([[.055,0],[.052,.025],[.046,.11],[.031,.25],[.024,.36],[.025,.375],
    [.02,.375],[.019,.35],[.026,.24],[.045,.025]]),enamel);
  const from=new T.Vector3(.14,.12,0),to=new T.Vector3(.475,.293,0);
  stem.position.copy(from);stem.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.clone().sub(from).normalize());
  const rose=add(stem,'莲蓬喷头',turned([[.023,.36],[.028,.37],[.046,.384],[.058,.394],
    [.06,.401],[.055,.405],[.025,.413],[0,.414]]),band);
  const holes=new T.InstancedMesh(new T.CircleGeometry(.0023,7),new T.MeshStandardMaterial({color:0x38392f}),31);
  const pose=new T.Object3D();pose.rotation.x=-Math.PI/2;
  for(let i=0;i<31;i++){
    const r=.048*Math.sqrt(i/31),a=i*2.39996;pose.position.set(r*Math.cos(a),.415-.009*(r/.055)**2,r*Math.sin(a));
    pose.updateMatrix();holes.setMatrixAt(i,pose.matrix);
  }
  rose.add(holes);
  const outlet=new T.Object3D();outlet.position.y=.415;stem.add(outlet);
  cup.position.set(-2.2,1.14,-1.05);can.position.set(-3.45,.65,-.18);scene.add(cup,can);
  const stand=new T.Group();stand.name='浇水壶置物台';stand.position.set(can.position.x,0,can.position.z);scene.add(stand);
  const timber=new T.MeshStandardMaterial({color:0x946e4c,roughness:.54});
  add(stand,'木托盘',turned([[0,.604],[.215,.604],[.232,.608],[.241,.622],[.243,.64],[.236,.65],[0,.65]]),timber);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3,leg=add(stand,'车木脚',turned([[.023,0],[.027,.008],[.02,.027],[.021,.064],[.016,.13],
      [.021,.39],[.031,.49],[.033,.52],[.027,.537],[.031,.55],[.03,.613]]),timber);
    leg.position.set(.16*Math.cos(a),0,.16*Math.sin(a));
  }
  return {cup,can,surface,outlet};
}

export function dressReadingCopy(book){
  const paper=new T.MeshStandardMaterial({color:0xf7efd8,side:T.DoubleSide,roughness:.92});
  const binding=new T.MeshStandardMaterial({color:0x334d49,roughness:.7});
  for(const [i,page] of book.children.slice().entries()){
    const side=i===0?-1:1;
    const c=document.createElement('canvas');c.width=256;c.height=384;const ctx=c.getContext('2d');
    ctx.fillStyle='#f8f2df';ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle='#685d4b';ctx.font='15px Georgia';ctx.fillText(i?'RESEARCH NOTES':'RIVALRY',24,40);
    ctx.lineWidth=1;ctx.strokeStyle='#ae9777';ctx.beginPath();ctx.moveTo(24,49);ctx.lineTo(231,49);ctx.stroke();
    ctx.fillStyle='#988c79';
    for(let line=0;line<24;line++){
      let x=24+(line%8===0?9:0);const y=68+line*11;
      for(let word=0;x<202;word++){
        const w=8+(word*17+line*11)%23;ctx.fillRect(x,y,w,1.5);x+=w+4;
        if(line%8===7&&word===3)break;
      }
    }
    ctx.font='11px Georgia';ctx.fillText(String(38+i),122,355);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
    const material=paper.clone();material.map=texture;
    const sheet=new T.PlaneGeometry(.22,.32,18,2);sheet.rotateX(-Math.PI/2);
    const points=sheet.attributes.position;
    for(let k=0;k<points.count;k++){
      const u=points.getX(k)*side/.22+.5;
      points.setY(k,.009+.014*Math.sin(Math.PI*u)-.003*u);
    }
    sheet.computeVertexNormals();add(page,'弯曲的书页',sheet,material);
    const cover=add(page,'布面书封',new T.BoxGeometry(.225,.005,.327),binding);cover.position.y=-.0115;
  }
}
