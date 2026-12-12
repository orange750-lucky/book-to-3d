import * as T from '../../vendor/three/three.module.js';
import {walkBlockers} from './walk-collision.js';

// Narrow phase in the moving part's coordinates. A batched furnishing's
// world bounds can straddle a doorway even when its triangles are clear.
const caps = new WeakMap();
function capTriangles(geometry) {
 if(caps.has(geometry))return caps.get(geometry);
 const points=geometry.attributes.position, top=geometry.boundingBox.max.z, faces=[];
 // ExtrudeGeometry emits unindexed triangles. Each top triangle sweeps one
 // solid prism through the thickness, including around the cutout for glass.
 for(let i=0;i<points.count;i+=3){
  if(points.getZ(i)!==top||points.getZ(i+1)!==top||points.getZ(i+2)!==top)continue;
  faces.push([0,1,2].map(j=>new T.Vector2(points.getX(i+j),points.getY(i+j))));
 }
 caps.set(geometry,faces);
 return faces;
}

function clip(points,distance){
 const clipped=[];
 let previous=points[points.length-1], from=distance(previous);
 for(const point of points){
  const to=distance(point);
  if((from<0)!==(to<0))clipped.push(previous.clone().lerp(point,from/(from-to)));
  if(to>=0)clipped.push(point);
  previous=point;from=to;
 }
 return clipped;
}

function hitsExtrusion(geometry,triangle){
 const {min,max}=geometry.boundingBox;
 let slice=clip([triangle.a,triangle.b,triangle.c],v=>v.z-min.z);
 if(!slice.length)return false;
 slice=clip(slice,v=>max.z-v.z);
 if(!slice.length)return false;
 return capTriangles(geometry).some(face=>{
  let polygon=slice;
  for(let i=0;i<3;i++){
   const a=face[i],b=face[(i+1)%3];
   polygon=clip(polygon,v=>(b.x-a.x)*(v.y-a.y)-(b.y-a.y)*(v.x-a.x));
   if(!polygon.length)return false;
  }
  return true;
 });
}

function intersectsPart(part, obstacle) {
 const base = new T.Matrix4().copy(part.matrixWorld).invert().multiply(obstacle.matrixWorld);
 const bounds = part.geometry.boundingBox;
 const geometry = obstacle.geometry, points = geometry.attributes.position, index = geometry.index;
 const triangle = new T.Triangle(), corners=[triangle.a,triangle.b,triangle.c];
 const matrix=new T.Matrix4(), instance=new T.Matrix4();
 for(let n=0;n<(obstacle.isInstancedMesh?obstacle.count:1);n++){
  matrix.copy(base);
  if(obstacle.isInstancedMesh){
   obstacle.getMatrixAt(n,instance);
   matrix.multiply(instance);
  }
  for(let i=0;i<(index?.count??points.count);i+=3){
   for(let j=0;j<3;j++){
    corners[j].fromBufferAttribute(points,index ? index.getX(i+j) : i+j).applyMatrix4(matrix);
   }
   if(bounds.intersectsTriangle(triangle)
     && (part.geometry.type!=='ExtrudeGeometry'||hitsExtrusion(part.geometry,triangle)))return true;
  }
 }
 return false;
}

export function doorObstructed(door,pos,solids){
 const parts=[];
 for(const hinge of [door.hinge,door.mate]){
  hinge?.traverse(o=>{if(o.isMesh)parts.push(o)});
 }
 if(walkBlockers(pos,parts,true).length)return true;
 const own=new Set(parts),whole=new T.Box3();
 const boxes=parts.map(part=>{
  if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
  const box=part.geometry.boundingBox.clone().applyMatrix4(part.matrixWorld);
  whole.union(box);
  return box;
 });
 for(const mesh of solids){
  if(own.has(mesh)||!mesh.parent||mesh.userData.walkSupport)continue;
  let ignored=false;
  for(let o=mesh;o;o=o.parent)if(!o.visible||o.userData.collidable===false){ignored=true;break}
  if(ignored)continue;
  const box=mesh.userData.collisionMatrix?.equals(mesh.matrixWorld)
   ? mesh.userData.collisionBox : new T.Box3().setFromObject(mesh);
  if(!whole.intersectsBox(box))continue;
  if(parts.some((part,i)=>boxes[i].intersectsBox(box)&&intersectsPart(part,mesh)))return true;
 }
 return false;
}

function setAngle(door,angle){
 door.hinge.rotation.y=angle;
 door.hinge.updateWorldMatrix(true,true);
 if(door.mate){
  door.mate.rotation.y=-angle;
  door.mate.updateWorldMatrix(true,true);
 }
}

export function advanceDoor(door,target,isBlocked){
 const start=door.hinge.rotation.y,steps=Math.max(1,Math.ceil(Math.abs(target-start)/.012));
 for(let i=1;i<=steps;i++){
  const safe=door.hinge.rotation.y,candidate=T.MathUtils.lerp(start,target,i/steps);
  setAngle(door,candidate);
  if(isBlocked()){
   let good=safe,bad=candidate;
   for(let j=0;j<8;j++){setAngle(door,(good+bad)/2);if(isBlocked())bad=door.hinge.rotation.y;else good=door.hinge.rotation.y}
   setAngle(door,good);return false;
  }
 }
 return true;
}
