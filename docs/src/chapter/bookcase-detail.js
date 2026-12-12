import * as T from '../../vendor/three/three.module.js';

function texture(width,height,paint){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  paint(canvas.getContext('2d'),width,height);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
const titles=['COMPUTING','OPTICS','ALGEBRA','ROBOTICS','LOGIC','SIGNALS','LEARNING','DYNAMICS','VISION'];
const colors=['#294b50','#855546','#3e435d','#a97942','#6c493c','#475b45','#453d46','#86654d','#364453'];
function binding(index){
  const series=Math.floor(index/9), number=String(index+1).padStart(2,'0');
  return texture(192,560,(c,w,h)=>{
    c.fillStyle=colors[index%9];c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=3){
      c.fillStyle=y%2?'#ffffff11':'#00000017';c.fillRect(0,y,w,1);
    }
    for(let x=0;x<w;x+=3){c.fillStyle='#0000000a';c.fillRect(x,0,1,h);}
    const foil=series===2?'#e7dfc5':'#ddc48e';
    c.textAlign='center';c.textBaseline='middle';
    if(series===0){
      c.fillStyle='#342f2d';c.fillRect(10,50,w-20,93);
      c.strokeStyle=foil;c.strokeRect(15,56,w-30,81);
      c.fillStyle=foil;c.font='24px Georgia';c.fillText('VOL. '+number,w/2,98);
      for(const y of [23,29,437,444,524])c.fillRect(12,y,w-24,2);
    }else if(series===1){
      c.fillStyle='#e1d4b5';c.fillRect(6,27,w-12,147);
      c.fillStyle='#514b43';c.font='bold 52px Georgia';c.fillText(number,w/2,94);
      c.fillRect(32,135,w-64,2);
    }else{
      c.fillStyle=foil;c.fillRect(13,35,5,114);
      c.font='bold 48px Georgia';c.fillText(number,w*.54,94);
      c.fillRect(18,158,w-36,2);
    }
    c.save();c.translate(w/2,303);c.rotate(-Math.PI/2);c.fillStyle=foil;
    c.font=series===1?'bold 33px sans-serif':'bold 36px Georgia';
    c.fillText(titles[index%9],0,0,238);c.restore();
    c.fillStyle=foil;c.font='16px Georgia';
    c.fillText(['MONOGRAPHS','FIELD NOTES','STUDIES'][series]||'STUDIES',w/2,475,w-28);
    c.beginPath();c.moveTo(w/2,495);c.lineTo(w/2+7,502);c.lineTo(w/2,509);
    c.lineTo(w/2-7,502);c.closePath();c.fill();
  });
}
export function refineBookcase(root){
  const body=root.getObjectByName('Bookcase body');
  if(!body || body.userData.finishedBookcase)return;
  const books=root.children.filter(o=>/^Book \d+$/.test(o.name)).sort((a,b)=>a.name.localeCompare(b.name));
  const box=new T.Box3().setFromObject(body),front=-3.84,back=box.min.x;
  const center=(front+back)/2,depth=front-back,z=body.position.z;
  const woodMap=texture(512,128,(c,w,h)=>{
    c.fillStyle='#886449';c.fillRect(0,0,w,h);
    for(let i=0;i<220;i++){
      const y=(i*.61803399%1)*h, offset=Math.sin(i*5.81)*3;
      c.beginPath();c.moveTo(0,y);
      c.bezierCurveTo(w*.37,y+offset,w*.68,y-offset*.8,w,y+offset*.2);
      c.strokeStyle=i%3?'#463b3027':'#dfb5882e';c.lineWidth=.45+(i%7)*.095;c.stroke();
    }
  });
  const wood=new T.MeshStandardMaterial({map:woodMap,roughness:.57});
  const dark=new T.MeshStandardMaterial({color:0x674732,roughness:.75});
  const cube=new T.BoxGeometry();
  function block(parent,name,mat,x,y,z,w,h,d){
    const mesh=new T.Mesh(cube,mat);mesh.name=name;mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    if(mat===wood){
      // Cut the visible grain along the shelf span and upright stiles.
      const board=cube.clone(), p=board.attributes.position, n=board.attributes.normal;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        let u,v;
        if(Math.abs(n.getX(i))>.5){[u,v]=d>h?[z,y]:[y,z];}
        else if(Math.abs(n.getY(i))>.5){[u,v]=d>w?[z,x]:[x,z];}
        else {[u,v]=h>w?[y,x]:[x,y];}
        board.attributes.uv.setXY(i,u+.5,v+.5);
      }
      mesh.geometry=board;
    }
    mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  for(const o of [...root.children])if(/^Bookcase |^Book spine label /.test(o.name))o.removeFromParent();
  const lining=block(root,'Bookcase body',dark,back+.035,1.45,z,.07,2.90,2.40);
  lining.userData.finishedBookcase=true;
  for(const side of [-1,1])block(root,'Bookcase side panel',wood,center,1.45,z+side*1.166,depth,2.9,.068);
  for(const y of [.14,.65,1.35,2.05,2.78]){
    block(root,'Bookcase shelf',wood,center,y,z,depth-.006,.064,2.27);
    block(root,'Bookcase shelf nosing',dark,front-.008,y-.015,z,.017,.015,2.27);
  }
  block(root,'Bookcase top cornice',wood,center,2.875,z,depth+.028,.054,2.42);
  block(root,'Bookcase plinth',dark,center,.072,z,depth-.03,.144,2.33);
  for(const bottom of [.682,1.382,2.082])for(const off of [-.38,.38]){
    const top=bottom===2.082?2.748:bottom+.636;
    block(root,'Bookcase vertical divider',wood,center,(bottom+top)/2,z+off,depth-.015,top-bottom,.035);
  }
  const paperMap=texture(128,256,(c,w,h)=>{
    c.fillStyle='#dcd1b8';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=2){
      c.fillStyle=y%14===0?'#8c785f77':'#fff4da7a';c.fillRect(0,y,w,1);
    }
  });
  // Sheets stack across the book's Z axis. The lines turn continuously
  // from the fore edge onto the exposed head and tail of the text block.
  const sheets=cube.clone(), verts=sheets.attributes.position, uv=sheets.attributes.uv;
  for(let i=0;i<verts.count;i++){
    uv.setXY(i,verts.getX(i)+verts.getY(i)+.5,verts.getZ(i)+.5);
  }
  const paper=new T.MeshStandardMaterial({map:paperMap,roughness:.94});
  const headbandMap=texture(96,16,(c,w,h)=>{
    c.fillStyle='#d4c197';c.fillRect(0,0,w,h);
    c.strokeStyle='#685144';c.lineWidth=3;
    for(let x=-8;x<w+8;x+=8){c.beginPath();c.moveTo(x,0);c.lineTo(x+5,h);c.stroke();}
  });
  const headband=new T.MeshStandardMaterial({map:headbandMap,roughness:.90});
  books.forEach((old,i)=>{
    const group=new T.Group();group.name=old.name;
    const row=Math.floor(i/9),column=i%9,cell=Math.floor(column/3),slot=column%3;
    const height=.34+((i*7)%8)*.027,width=.125+((i*3)%5)*.012,d=.39+.018*(i%3);
    group.position.set(front-.09-d/2,[.682,1.382,2.082][row]+height/2,z+(cell-1)*.76+(slot-1)*.18);
    old.removeFromParent();root.add(group);
    const cover=new T.MeshStandardMaterial({color:colors[i%9],roughness:.68});
    const pages=block(group,'Page block',paper,-.008,0,0,d-.026,height-.013,width-.012);
    pages.geometry=sheets;
    // The stitched headcap sits between boards inside their overhang.
    block(group,'Woven headband',headband,d/2-.009,height/2-.004,0,.010,.006,width-.012);
    for(const side of [-1,1])block(group,'Cloth cover',cover,0,0,side*(width/2-.003),d,height,.006);
    // An elliptical spine bows towards the reader. Its UVs follow the bend.
    const shape=new T.PlaneGeometry(1,1,12,1),attr=shape.attributes.position;
    for(let j=0;j<attr.count;j++){
      const u=attr.getX(j),v=attr.getY(j);
      attr.setXYZ(j,d/2+.013*Math.cos(u*Math.PI),v*height,-u*width);
    }
    shape.computeVertexNormals();
    const spine=new T.Mesh(shape,new T.MeshStandardMaterial({map:binding(i),side:T.DoubleSide,roughness:.72}));
    spine.name='Stamped cloth spine';group.add(spine);
  });
  root.updateMatrixWorld(true);
}
