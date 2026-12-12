import * as T from '../../vendor/three/three.module.js';
const cache=new WeakMap(),radius=.22;
// Minimum squared distance between two finite segments, including endpoints.
function segments(p,q,a,b){
 const u=q.clone().sub(p),v=b.clone().sub(a),w=p.clone().sub(a);
 const A=u.dot(u),B=u.dot(v),C=v.dot(v),D=u.dot(w),E=v.dot(w),den=A*C-B*B;
 let s=den>1e-12?T.MathUtils.clamp((B*E-C*D)/den,0,1):0;
 let t=C>1e-12?(B*s+E)/C:0;
 if(t<0){t=0;s=T.MathUtils.clamp(-D/A,0,1)}else if(t>1){t=1;s=T.MathUtils.clamp((B-D)/A,0,1)}
 return w.addScaledVector(u,s).addScaledVector(v,-t).lengthSq();
}
function triangles(mesh){
 mesh.updateWorldMatrix(true,false);const old=cache.get(mesh);
 if(old&&old.matrix.equals(mesh.matrixWorld)&&old.geometry===mesh.geometry)return old.items;
 const position=mesh.geometry.attributes.position,index=mesh.geometry.index,items=[];
 for(let i=0;i<(index?index.count:position.count);i+=3){const vertices=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld));const triangle=new T.Triangle(...vertices);items.push({triangle,bounds:new T.Box3().setFromPoints(vertices)})}
 cache.set(mesh,{matrix:mesh.matrixWorld.clone(),geometry:mesh.geometry,items});return items;
}
export function walkBlockers(pos,meshes,firstOnly=false){
 const start=new T.Vector3(pos.x,pos.y+.25+radius,pos.z),end=new T.Vector3(pos.x,pos.y+2.12-radius,pos.z);
 const box=new T.Box3().setFromPoints([start,end]).expandByScalar(radius),ray=new T.Ray(start,new T.Vector3(0,1,0)),out=[],closest=new T.Vector3(),hit=new T.Vector3();
 for(const mesh of meshes){let active=true;for(let o=mesh;o;o=o.parent)if(!o.visible||o.userData.collidable===false){active=false;break}if(!active)continue;
  mesh.updateWorldMatrix(true,false);
  if(!mesh.userData.collisionMatrix?.equals(mesh.matrixWorld)){mesh.userData.collisionBox=new T.Box3().setFromObject(mesh);mesh.userData.collisionMatrix=mesh.matrixWorld.clone()}
  const bounds=mesh.userData.collisionBox;
  if(mesh.userData.walkSupport&&bounds.max.y<=pos.y+.32)continue;
  if(!bounds?.intersectsBox(box))continue;
  for(const {triangle:t,bounds} of triangles(mesh)){if(!bounds.intersectsBox(box))continue;
   const crosses=ray.intersectTriangle(t.a,t.b,t.c,false,hit)&&hit.y<=end.y;
   if(crosses||t.closestPointToPoint(start,closest).distanceToSquared(start)<radius*radius||t.closestPointToPoint(end,closest).distanceToSquared(end)<radius*radius||segments(start,end,t.a,t.b)<radius*radius||segments(start,end,t.b,t.c)<radius*radius||segments(start,end,t.c,t.a)<radius*radius){out.push(mesh.name);break}
  }
  if(firstOnly&&out.length)return out;
 }
 return out;
}
