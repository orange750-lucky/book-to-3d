import * as T from '../../vendor/three/three.module.js';

const floorName = /(?:floor|carpet|rug|stage|threshold)/i;
const surfaceName = /desk top|table|bookcase shelf$|置物台|countertop|console top|nightstand|桌面|Dessert damask linen top/i;
export function supportKind(mesh) {
  for (let o = mesh; o; o = o.parent) {
    if (o.userData.servings || o.userData.plated) return;
    if (surfaceName.test(o.name)) return 'surface';
    if (floorName.test(o.name)) return 'floor';
  }
}
function normalY(hit) {
  return hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld)).y;
}
export function propPlacement({scene, pos, status, refresh}) {
  const wet = new T.MeshPhysicalMaterial({color:0x6faab7,transparent:true,opacity:.55,
    roughness:.12,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const spills = [], falls = [];
  function release(object, kind, hit, onImpact, releaseOrigin) {
    const support = supportKind(hit.object);
    if (!support || normalY(hit)<.82) return false;
    const target = hit.point;
    if (Math.hypot(pos.x-target.x,pos.z-target.z)>2.55 || Math.abs(target.y-pos.y)>2.5) {
      status('再走近一点，就能把物品放在那里。');return false;
    }
    const airborne = support === 'floor';
    const rotation = new T.Euler(0,object.rotation.y,0);
    if (kind==='book') rotation.x=Math.PI/2;
    if (airborne && kind==='cup') rotation.z=Math.PI/2;
    const heldRotation=object.quaternion.clone();
    const heldPosition=object.getWorldPosition(new T.Vector3());
    if(object.parent!==scene)scene.attach(object);
    object.rotation.copy(rotation);
    object.position.copy(target);
    const box=new T.Box3().setFromObject(object);
    object.position.y+=target.y-box.min.y+.002;
    const finalPosition=object.position.clone(),finalRotation=object.quaternion.clone();
    const surfaceRay=new T.Raycaster();
    // Check a supported footprint, so a cup can't balance in empty space off a table edge.
    const center=box.getCenter(new T.Vector3());
    const half=box.getSize(new T.Vector3()).multiplyScalar(.42);
    const solids=[];
    scene.traverseVisible(o=>{if(o.isMesh && o!==object)solids.push(o)});
    const ignore=mesh=>{for(let p=mesh;p;p=p.parent)if(p===object||p.userData.collidable===false||p.userData.rig)return true;return false};
    for(const [dx,dz] of [[-half.x,-half.z],[half.x,-half.z],[-half.x,half.z],[half.x,half.z],[0,0]]) {
      surfaceRay.set(new T.Vector3(center.x+dx,target.y+.55,center.z+dz),new T.Vector3(0,-1,0));
      surfaceRay.far=.61;
      const below=surfaceRay.intersectObjects(solids,false).find(h=>!ignore(h.object));
      if(!below || Math.abs(below.point.y-target.y)>.045 || supportKind(below.object)!==support) {
        object.position.copy(heldPosition);object.quaternion.copy(heldRotation);
        status('这里空间不够，请点一块平整、空着的地方。');return false;
      }
    }
    object.visible=true;object.userData.collidable=!airborne;
    if(airborne){
      // Release above the chosen footprint; accelerate under gravity to contact.
      object.position.copy(releaseOrigin || heldPosition);
      object.position.y=Math.max(object.position.y,finalPosition.y+.3);
      object.quaternion.copy(heldRotation);
      falls.push({object,finalPosition,finalRotation,heldRotation,origin:object.position.clone(),t:0,onImpact});
    } else refresh();
    return true;
  }
  function spill(at) {
    const shape=new T.Shape();
    for(let i=0;i<=48;i++){
      const a=i*Math.PI/24,r=.25+.028*Math.sin(3*a)+.016*Math.cos(5*a);
      const x=Math.cos(a)*r,z=Math.sin(a)*r*.73;
      if(i===0)shape.moveTo(x,z);else shape.lineTo(x,z);
    }
    const puddle=new T.Mesh(new T.ShapeGeometry(shape),wet);
    puddle.rotation.x=-Math.PI/2;puddle.position.copy(at);puddle.position.y+=.004;
    puddle.userData.collidable=false;scene.add(puddle);spills.push(puddle);
    if(spills.length>12){const old=spills.shift();old.removeFromParent();old.geometry.dispose()}
  }
  function update(dt){
    for(let i=falls.length-1;i>=0;i--){
      const f=falls[i];f.t+=dt;const fall=.5*9.81*f.t*f.t;
      f.object.position.y=Math.max(f.finalPosition.y,f.origin.y-fall);
      const progress=Math.min(1,f.t/Math.sqrt(2*(f.origin.y-f.finalPosition.y)/9.81));
      f.object.position.x=T.MathUtils.lerp(f.origin.x,f.finalPosition.x,progress);
      f.object.position.z=T.MathUtils.lerp(f.origin.z,f.finalPosition.z,progress);
      f.object.quaternion.slerpQuaternions(f.heldRotation,f.finalRotation,progress);
      if(f.object.position.y===f.finalPosition.y){falls.splice(i,1);f.object.userData.collidable=true;f.onImpact?.();refresh()}
    }
  }
  function wetPatch(from,to) {
    for(const patch of spills){
      if(Math.abs(to.y-patch.position.y)>.12)continue;
      // Sweep the shoe footprint across the puddle rather than sampling the
      // endpoint alone. In scaled coordinates its outline is a unit ellipse.
      const x=(from.x-patch.position.x)/.30,z=(from.z-patch.position.z)/.24;
      const dx=(to.x-from.x)/.30,dz=(to.z-from.z)/.24;
      const t=T.MathUtils.clamp(-(x*dx+z*dz)/(dx*dx+dz*dz||1),0,1);
      if((x+t*dx)**2+(z+t*dz)**2<=1)return patch;
    }
    return null;
  }
  return {release,spill,update,wetPatch,falling:o=>falls.some(f=>f.object===o)};
}
