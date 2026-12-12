import * as T from '../../vendor/three/three.module.js';

const tau = Math.PI*2;
const sizes = new T.Vector3();
const bounds = node => new T.Box3().setFromObject(node);

// Millimetre-scale warp and weft underneath a low-contrast satin foliate repeat.
function jacquard() {
  const n=256, data=new Uint8Array(n*n*4);
  for(let y=0; y<n; y++) for(let x=0; x<n; x++) {
    const u=x*tau/n, v=y*tau/n, stem=.78*Math.sin(v);
    const leaf=Math.cos(2*(u-stem))+.58*Math.cos(2*v+2*Math.sin(u-stem));
    const satin=leaf>.84, weave=((((satin ? x*2+y : x+y*2)%5)/4)-.5)*12;
    const tone=227+weave+(satin?12:0)+2*Math.sin(5*u+3*v);
    const i=4*(y*n+x);
    data[i]=tone; data[i+1]=tone-2; data[i+2]=tone-7; data[i+3]=255;
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
const textile=jacquard();
export const buffetDamask=new T.MeshStandardMaterial({
  color:0xfff9eb,map:textile,bumpMap:textile,bumpScale:.00045,roughness:.84,side:T.DoubleSide
});
const tableDamask=buffetDamask.clone();
tableDamask.vertexColors=true;
const velvet=new T.MeshStandardMaterial({color:0x375456,roughness:.91,side:T.DoubleSide});
const braid=new T.MeshStandardMaterial({color:0xb39769,metalness:.38,roughness:.49,side:T.DoubleSide});

function surface(columns,rows,vertex,colored=false) {
  const pos=[],uv=[],colors=[],indices=[];
  for(let j=0;j<=rows;j++) for(let i=0;i<=columns;i++) {
    const [x,y,z,u,v,shade]=vertex(i/columns,j/rows);
    pos.push(x,y,z); uv.push(u,v);
    if(colored)colors.push(1,1-shade*.13,1-shade*.33);
    if(i && j){
      const d=j*(columns+1)+i, a=d-columns-2;
      indices.push(a,d-1,d,a,d,a+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(colored)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

// Keep a metre frame on the prop even where its imported transform is rotated
// and non-uniformly scaled. The engine tests ancestor flags for physics/picking.
function frameOn(prop,name,origin) {
  const frame=new T.Group();
  frame.name=name;frame.userData.collidable=false;
  prop.updateWorldMatrix(true,false);
  frame.matrix.copy(prop.matrixWorld).invert().multiply(new T.Matrix4().makeTranslation(...origin.toArray()));
  frame.matrixAutoUpdate=false;prop.add(frame);
  return frame;
}
function detail(frame,name,geometry,material) {
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;mesh.raycast=()=>{};frame.add(mesh);return mesh;
}

// Find the actual tabletop's convex perimeter in the furnished room. The
// imported dining mesh includes apron and legs as well as the top in one mesh.
function topOutline(table,center,y) {
  const points=[],p=new T.Vector3();
  table.traverse(o=>{
    if(!o.isMesh)return;
    const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);
      if(p.y>=y-.012)points.push(new T.Vector2(p.x-center.x,p.z-center.z));
    }
  });
  points.sort((a,b)=>a.x-b.x || a.y-b.y);
  const half=sequence=>{
    const h=[];
    for(const p of sequence){
      while(h.length>=2){
        const a=h[h.length-2], b=h[h.length-1];
        if((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>1e-9)break;
        h.pop();
      }
      h.push(p);
    }
    h.pop();return h;
  };
  return half(points).concat(half(points.reverse()));
}
function dressTable(table) {
  const b=bounds(table),center=b.getCenter(new T.Vector3());center.y=b.max.y;
  const hull=topOutline(table,center,b.max.y);
  if(hull.length<3)return;
  const half=b.getSize(new T.Vector3()).multiplyScalar(.5);
  const radius=Math.hypot(half.x,half.z)+.13;
  const bearings=[];
  for(let i=0;i<192;i++)bearings.push(i*tau/192);
  for(const p of hull)bearings.push((Math.atan2(p.y,p.x)+tau)%tau);
  bearings.sort((a,b)=>a-b);bearings.push(tau);
  const sections=bearings.map(angle=>{
    const x=Math.cos(angle),z=Math.sin(angle);
    let edge=Infinity;
    for(let i=0;i<hull.length;i++){
      const a=hull[i],b=hull[(i+1)%hull.length],dx=b.x-a.x,dz=b.y-a.y;
      const denom=x*dz-z*dx;
      if(denom>1e-9)edge=Math.min(edge,(a.x*dz-a.y*dx)/denom);
    }
    return {x,z,edge,angle};
  });
  // A circular blank drops further at the middle of each side. The first
  // rings lie flat under the existing plates, bouquet and narrow table runner.
  const frames=22, geo=surface(sections.length-1,frames,(u,v)=>{
    const {x,z,edge,angle}=sections[Math.round(u*(sections.length-1))];
    const row=Math.round(v*frames), fall=Math.max(0,(row-3)/(frames-3));
    const hanging=radius-edge;
    const folds=Math.sin(17*angle+.65*Math.sin(3*angle)+.45*fall);
    const secondary=Math.cos(29*angle-2*fall);
    const ripple=(.022+.02*folds+.008*secondary)*fall**1.35;
    // The runner crosses both short ends and hangs 19 cm down the table.
    const spine=Math.min(1,Math.abs(x)*3+.04);
    const radial=row<=3?edge*row/3:edge+.002+.004*Math.sin(fall*Math.PI)+ripple*spine;
    const y=.0013-hanging*fall+.024*fall**2*folds;
    const cut=row<=3?radial:edge+hanging*fall;
    const embroidered=row===frames-1 || row===frames-3 ? .68 : 0;
    return [x*radial,y,z*radial,x*cut/.24,z*cut/.24,embroidered];
  },true);
  const frame=frameOn(table,'Round-cut banquet linen',center);
  detail(frame,'Jacquard cloth with bound hem',geo,tableDamask);
}
// One repeat contains six staggered 14 cm oak boards. Project the UVs into
// local stage metres so the end faces and the shallow step treads retain scale.
function oakBoards(){
  const w=512,h=192,bytes=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const board=Math.floor(y/32),cross=(y%32)/32,grain=32*cross+1.7*Math.sin(tau*x/w+board);
    const pore=Math.sin(grain*4+Math.sin(grain))*3+Math.cos(grain)*4;
    const joint=y%32===0 || (x+board*179)%512<2;
    const tone=joint?-30:pore+5*Math.cos(board*4);
    bytes.set([153+tone,112+tone,77+tone,255],(y*w+x)*4);
  }
  const map=new T.DataTexture(bytes,w,h);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  return new T.MeshStandardMaterial({map,roughness:.61});
}
function layDeck(node,material){
  const geo=node.geometry.clone(), {position,normal,uv}=geo.attributes;
  const point=new T.Vector3(),n=new T.Vector3();
  const normalMatrix=new T.Matrix3().getNormalMatrix(node.matrixWorld);
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld);
    n.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();
    uv.setXY(i,(Math.abs(n.x)>.7?point.z:point.x)/1.78,(Math.abs(n.y)>.7?point.z:point.y)/.84);
  }
  node.geometry=geo;node.material=material;
}
function theater(root) {
  const curtain=root.getObjectByName('Pleated stage curtain');
  const screen=root.getObjectByName('Projection frame');
  const stage=root.getObjectByName('Ballroom stage');
  if(!curtain || !screen || !stage)return;
  const boards=oakBoards();layDeck(stage,boards);
  const b=bounds(curtain),s=bounds(screen),size=b.getSize(sizes);
  const center=b.getCenter(new T.Vector3());
  const frame=frameOn(curtain,'Tailored stage drapery',center);
  // Gathered side legs pull away from the image at waist height. Both ends
  // touch the curtain plane; the gold cords follow its gathered cross-section.
  const wing=(s.min.x-b.min.x)-.018;
  for(const side of [-1,1]) {
    function leg(u,v){
      const pinch=Math.exp(-(((v-.59)/.13)**2));
      const width=wing*(1-.64*pinch-.12*Math.sin(Math.PI*v));
      const fold=Math.cos(u*tau*4+.8*Math.sin(v*3))*(1-.55*pinch);
      return [side*(size.x/2-.006-width*u),size.y*(.5-v)+.018*v*v*fold,
        .113+.033*fold+.025*Math.sin(v*Math.PI),u,v];
    }
    detail(frame,'Gathered velvet wing',surface(44,48,leg),velvet);
    detail(frame,'Woven curtain tie',surface(44,3,(u,v)=>{
      const p=leg(u,.581+.014*v+.009*Math.sin(Math.PI*u));p[2]+=.003;return p;
    }),braid);
  }
  const clearance=b.max.y-s.max.y-.025;
  detail(frame,'Scalloped velvet pelmet',surface(160,12,(u,v)=>{
    const scallop=Math.sin(Math.PI*u*5)**2;
    const drop=clearance*(.40+.58*scallop);
    return [(u-.5)*size.x,size.y/2-v*drop,.086+.011*Math.cos(u*tau*35+1.6*v),u,v];
  }),velvet);

  // Face the step risers with a rounded timber nosing and a small brass bead.
  // Keep both inside the height of the original tread and within one centimetre of its toe.
  for(const name of ['Stage step 1','Stage step 2']){
    const step=root.getObjectByName(name);if(!step)continue;
    layDeck(step,boards);
    const bb=bounds(step),w=bb.max.x-bb.min.x;
    const origin=new T.Vector3((bb.max.x+bb.min.x)/2,bb.max.y,bb.max.z);
    const trim=frameOn(step,'Fitted tread nosing',origin);
    const profile=[[0,-.048],[.005,-.043],[.010,-.028],[.009,-.012],[.004,-.006]];
    detail(trim,'Bullnose brass lip',surface(1,profile.length-1,(u,v)=>{
      const [z,y]=profile[Math.round(v*(profile.length-1))];
      return [(u-.5)*(w-.02),y,z,u,v];
    }),braid);
  }
}
export function finishBanquet(root) {
  const furniture=root.getObjectByName('Imported banquet tables');
  if(!furniture || furniture.userData.hasBanquetLinen)return;
  root.updateWorldMatrix(true,true);
  for(const table of furniture.children)if(/^Banquet table \d+$/.test(table.name))dressTable(table);
  theater(root);furniture.userData.hasBanquetLinen=true;
}
