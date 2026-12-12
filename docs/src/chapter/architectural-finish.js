import * as T from '../../vendor/three/three.module.js';
import {mergeGeometries} from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

function surfaceTile(paint,size=512){
  const c=document.createElement('canvas');c.width=c.height=size;
  paint(c.getContext('2d'),size);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}
function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
function mineralFinish(){
  return surfaceTile((c,size)=>{
    const rand=random(807), pixels=c.createImageData(size,size);
    // Periodic value noise gives the plaster a soft trowelled variation at
    // wall scale, with progressively finer mineral grains on top of it.
    const fields=[4,12,32].map(n=>({n,v:Float32Array.from({length:n*n},rand)}));
    function noise({n,v},x,y){
      const a=x/size*n,b=y/size*n,i=Math.floor(a),j=Math.floor(b);
      const t=a-i,u=b-j,tx=t*t*(3-2*t),ty=u*u*(3-2*u);
      const at=(dx,dy)=>v[((j+dy)%n)*n+(i+dx)%n];
      return T.MathUtils.lerp(T.MathUtils.lerp(at(0,0),at(1,0),tx),T.MathUtils.lerp(at(0,1),at(1,1),tx),ty);
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const shade=210+noise(fields[0],x,y)*16+noise(fields[1],x,y)*11+noise(fields[2],x,y)*6+rand()*9;
      const i=4*(x+y*size);
      pixels.data.set([shade+4,shade+1,shade-4,255],i);
    }
    c.putImageData(pixels,0,0);
  },256);
}
function parquet(){
  return surfaceTile((c,size)=>{
    const plank=size/8, length=plank*4;
    c.fillStyle='#856d51';c.fillRect(0,0,size,size);
    function board(x,y,turn,seed){
      const rand=random(seed+2391),tone=Math.round(rand()*20);
      c.save();c.translate(x,y);c.rotate(turn);
      c.fillStyle='rgb('+(166+tone)+','+(133+tone)+','+(98+tone)+')';
      c.fillRect(.8,.8,length-1.6,plank-1.6);
      c.beginPath();c.rect(1,1,length-2,plank-2);c.clip();
      for(let k=0;k<95;k++){
        const yy=rand()*plank,bow=(rand()-.5)*12;
        c.strokeStyle=k%3?'rgba(72,44,21,.11)':'rgba(253,226,177,.23)';
        c.lineWidth=.3+rand()*.9;c.beginPath();c.moveTo(-2,yy);
        c.bezierCurveTo(length*.32,yy+bow,length*.70,yy-bow,length+2,yy+bow*.3);c.stroke();
      }
      c.restore();
    }
    for(let n=-13;n<14;n++)for(let row=-3;row<4;row++){
      const x=(-n+4*row)*plank,y=(n+4*row)*plank;
      const seed=((n%4+4)%4)*41+((row%2+2)%2)*613;
      board(x,y,0,seed);board(x+length+plank,y,Math.PI/2,seed+73);
    }
  });
}
// Store UVs in metres so adjoining wall sections continue seamlessly over
// the original GLB nodes, whose unit cubes have different object scales.
function finishSurface(mesh,material,metres){
  const g=mesh.geometry.clone(),p=g.attributes.position,n=g.attributes.normal;
  const uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2);
  const xyz=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for(let i=0;i<p.count;i++){
    xyz.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
    normal.fromBufferAttribute(n,i).applyMatrix3(matrix).normalize();
    if(Math.abs(normal.y)>.75)uv.setXY(i,xyz.x/metres,xyz.z/metres);
    else uv.setXY(i,(Math.abs(normal.x)>.7?xyz.z:xyz.x)/metres,xyz.y/metres);
  }
  g.setAttribute('uv',uv);mesh.geometry=g;mesh.material=material;
}
function box(parent,name,material,x,y,z,w,h,d){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
  mesh.name=name;mesh.position.set(x,y,z);parent.add(mesh);mesh.updateWorldMatrix(true,false);
  return mesh;
}
// A mitred plaster profile around a rectangular opening. Lofting the entire
// cross-section produces continuous corners, including the bead and ogee.
function surround(w,h,profile){
  const vertices=[],indices=[];
  for(const [inset,relief] of profile){
    const x=w/2-inset,y=h/2-inset;
    vertices.push(-x,-y,relief,x,-y,relief,x,y,relief,-x,y,relief);
  }
  for(let j=1;j<profile.length;j++)for(let k=0;k<4;k++){
    const a=(j-1)*4+k,b=(j-1)*4+(k+1)%4;
    indices.push(a,b,b+4,a,b+4,a+4);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
const bead=[[0,0],[.003,.012],[.009,.018],[.015,.018],[.019,.012],[.025,.009],[.030,.012],[.036,.007],[.039,0]];
const cornice=[[0,-.12],[.012,-.12],[.018,-.103],[.027,-.098],[.037,-.081],[.047,-.057],[.061,-.041],[.08,-.033],[.086,-.017],[.102,-.013],[.106,0]];

function recessedView(root,wall,pane,material,url){
  const b=new T.Box3().setFromObject(wall), opening=new T.Box3().setFromObject(pane);
  const {min:a,max:c}=b,{min:l,max:r}=opening;
  wall.removeFromParent();
  function section(name,x0,x1,y0,y1){
    if(x1<=x0||y1<=y0)return;
    const mesh=box(root,name,material,(x0+x1)/2,(y0+y1)/2,(a.z+c.z)/2,x1-x0,y1-y0,c.z-a.z);
    finishSurface(mesh,material,2.7);
  }
  section(wall.name,a.x,l.x,a.y,c.y);
  section(wall.name+' right',r.x,c.x,a.y,c.y);
  section(wall.name+' sill',l.x,r.x,a.y,l.y);
  section(wall.name+' lintel',l.x,r.x,r.y,c.y);
  // Recess with opaque sides: even an oblique view meets a real reveal.
  const back=a.z-.48,depth=c.z-back,cz=(c.z+back)/2;
  for(const x of [l.x-.035,r.x+.035])box(root,'Window reveal',material,x,(l.y+r.y)/2,cz,.07,r.y-l.y,depth);
  for(const y of [l.y-.035,r.y+.035])box(root,'Window reveal',material,(l.x+r.x)/2,y,cz,r.x-l.x+.14,.07,depth);
  windowPicture(root,pane.name+' exterior view',url,l.x,r.x,l.y,r.y,back);
  pane.material.opacity=.16;
}
function windowPicture(root,name,url,left,right,bottom,top,z){
  const w=right-left,h=top-bottom,aspect=w/h;
  const map=new T.TextureLoader().load(url,t=>{
    const ratio=t.image.width/t.image.height;
    if(ratio>aspect)t.repeat.x=aspect/ratio;
    else t.repeat.y=ratio/aspect;
    t.offset.set((1-t.repeat.x)/2,(1-t.repeat.y)/2);
  });
  map.colorSpace=T.SRGBColorSpace;
  const view=new T.Mesh(new T.PlaneGeometry(w+.01,h+.01),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  view.name=name;view.position.set((left+right)/2,(bottom+top)/2,z);root.add(view);
}
export function finishArchitecture(root){
  root.updateWorldMatrix(true,true);
  const chalk=mineralFinish();
  const plaster=color=>new T.MeshStandardMaterial({color,map:chalk,bumpMap:chalk,bumpScale:.009,roughness:.88});
  const cream=plaster(0xf0e8da),sage=plaster(0xb3bdb1),parchment=plaster(0xe8ddca);
  const enamel=new T.MeshStandardMaterial({color:0xe3d6bd,roughness:.5,side:T.DoubleSide});
  const mouldings=[];
  const hallLeft=box(root,'Ballroom left wall',cream,-12,-5.4,0,.16,5.2,12);
  const suiteLeft=box(root,'Penthouse left wall',sage,-8,10,0,.16,4,8);
  finishSurface(hallLeft,cream,2.7);finishSurface(suiteLeft,sage,2.7);
  // Trim at the top of the exported ballroom walls leaves a band of sky
  // between the wall at 4.6m and the ceiling at 5.2m.
  for(const [x,z,w,d] of [[0,-6,24,.16],[0,6,24,.16],[12,0,.16,12]])
    finishSurface(box(root,'Ballroom upper wall',cream,x,-3.085,z,w,.63,d),cream,2.7);
  for(const mesh of root.children){
    if(!mesh.isMesh)continue;
    const n=mesh.name;
    if(/^(Apartment front wall|Apartment closed side-wall|Back wall$|Left wall$|Right wall |Apartment doorway (return|header)|Apartment arch surround)/.test(n))finishSurface(mesh,parchment,2.7);
    if(/^(Penthouse (hinge-side wall|front wall|back wall$|right wall$|doorway (return|header)|arch surround)|Ballroom (front wall|right wall$|doorway (return|header)))/.test(n))finishSurface(mesh,cream,2.7);
  }
  for(const [wall,pane,mat,url] of [['Back wall','Window glass',parchment,'brooklyn'],['Ballroom back wall','Ballroom window wall',cream,'tahoe']]){
    recessedView(root,root.getObjectByName(wall),root.getObjectByName(pane),mat,'./assets/views/'+url+'.jpg');
  }
  // The baked suite has bright opaque faces inside its window surround.
  // Fit the outdoor view behind the new sash rebates and in front of that bake.
  const suiteWindow=new T.Box3().setFromObject(root.getObjectByName('Suite clear glazing'));
  windowPicture(root,'Penthouse lakeside view','./assets/views/tahoe.jpg',suiteWindow.min.x,suiteWindow.max.x,
    suiteWindow.min.y,suiteWindow.max.y,suiteWindow.min.z-.012);
  for(const piece of [...root.children]){
    if(/^(Ceiling (beam|coffer)|Ballroom wall gold moulding)/.test(piece.name))piece.removeFromParent();
  }
  const coffer=[[0,0],[.018,-.025],[.029,-.067],[.06,-.085],[.09,-.085],[.117,-.074],
    [.129,-.056],[.164,-.044],[.177,-.023],[.198,-.016],[.208,0]];
  for(let row=0;row<4;row++)for(let col=0;col<6;col++){
    mouldings.push(surround(3.89,2.87,coffer).rotateX(-Math.PI/2)
      .translate(-10+col*4,-2.845,-4.5+row*3));
  }
  finishSurface(root.getObjectByName('Ballroom floor'),new T.MeshStandardMaterial({map:parquet(),roughness:.52}),2.85);
  for(const [width,depth,height] of [[9.85,7.85,3.96],[15.85,7.85,11.95],[23.85,11.85,-2.86]]){
    mouldings.push(surround(width,depth,cornice).rotateX(-Math.PI/2).translate(0,height,0));
  }
  function panel(x,y,z,w,h,angle){
    mouldings.push(surround(w,h,bead).rotateY(angle).translate(x,y,z));
  }
  for(const face of root.children.filter(o=>/^Ballroom wall panel /.test(o.name))){
    const b=new T.Box3().setFromObject(face),c=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
    panel(c.x,c.y,b.min.z-.002,size.x-.11,size.y-.11,Math.PI);
  }
  // Paired hotel boiserie panels at chair-rail height, set off the jambs.
  for(const z of [-4.5,-1.5,1.5,4.5]){
    panel(-11.916,-6.82,z,2.72,1.71,Math.PI/2);
    panel(-11.916,-4.53,z,2.72,2.47,Math.PI/2);
  }
  for(const z of [-2.67,0,2.67])panel(-7.916,10.02,z,2.38,3.29,Math.PI/2);
  for(const x of [-3.85,-1.97,-.09])panel(x,1.94,3.915,1.62,3.16,Math.PI);
  // The guest rooms use the same plaster system with different painted
  // feature walls. Keep the floor, jambs and moving leaves independent.
  for(const number of ['207','307']){
    const room=root.getObjectByName('Guest room '+number),floor=room.position.y;
    for(const part of room.children.filter(obj=>/^Guest (facade|lintel|side wall|rear wall)$/.test(obj.name))){
      finishSurface(part,part.name==='Guest rear wall'?sage:cream,2.7);
    }
    for(const x of [3.31,5.34,7.37])panel(x,floor+1.94,13.512,1.80,3.26,Math.PI);
  }
  const trim=new T.Mesh(mergeGeometries(mouldings),enamel);trim.name='Room plaster cornices and fielded mouldings';
  trim.userData.collidable=false;root.add(trim);mouldings.forEach(g=>g.dispose());
}
