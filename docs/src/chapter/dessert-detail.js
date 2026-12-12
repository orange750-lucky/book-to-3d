import * as T from '../../vendor/three/three.module.js';
import {mergeGeometries} from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

import {buffetDamask,finishBanquet} from './banquet-detail.js';

const turn = Math.PI * 2;
const finish = (color, roughness = .65, metalness = 0) =>
  new T.MeshStandardMaterial({color, roughness, metalness});
const icing = finish(0xfff9ec, .52);
const silver = finish(0xd8dfe4, .22, .56);
const pearl = finish(0xf9eaca, .22, .24), crust = finish(0xc38444);
const ganache = finish(0x472820, .32), raspberry = finish(0xaf263f, .34);
const blush = finish(0xedb5b1), pistachio = finish(0xb7c897);
const glass = new T.MeshPhysicalMaterial({color:0xe0f1f1, transparent:true, opacity:.42,
  roughness:.11, clearcoat:1, depthWrite:false, side:T.DoubleSide});
icing.side = T.DoubleSide;

function mesh(parent, name, geometry, material, x = 0, y = 0, z = 0) {
  const item = new T.Mesh(geometry, material);
  item.name = name;
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function turned(profile, segments = 64) {
  return new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), segments);
}

// Gathered skirt: anchored at the tabletop, heavier folds and scallops at the hem.
function skirt(width, depth, height) {
  const positions = [], indices = [], uv = [];
  const sides = [[width,0], [0,depth], [-width,0], [0,-depth]];
  let x = -width/2, z = -depth/2, travelled = 0;
  for (const [dx,dz] of sides) {
    const length = Math.hypot(dx,dz), columns = Math.ceil(length * 45);
    const start = positions.length / 3;
    for (let i = 0; i <= columns; i++) {
      const u = i/columns, along = travelled + length*u;
      for (let j = 0; j <= 10; j++) {
        const v = j/10, phase = along*24 + .55*Math.sin(along*5 + v*2);
        const fold = Math.sin(Math.PI*u)**.3 * v * (.05 + .035*Math.cos(phase));
        positions.push(x+dx*u+dz/length*fold,
          -v*height + .045*v*v*(1+Math.sin(along*6)), z+dz*u-dx/length*fold);
        uv.push(along/.24,v*height/.24);
        if (i && j) {
          const d = start+i*11+j;
          indices.push(d-12,d-1,d,d-12,d,d-11);
        }
      }
    }
    x += dx; z += dz; travelled += length;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

function ornament(parent,name,geometry,material,x=0,y=0,z=0){
  const item=mesh(parent,name,geometry,material,x,y,z);
  item.userData.collidable=false;item.raycast=()=>{};return item;
}

// A continuous overcloth, pinned at the corners and between the swags.
// The binding follows the same catenary as the last row of the fabric.
function buffetValance(parent,w,d){
  const verts=[],uv=[],faces=[],bands=[],bandFaces=[];
  for(const [x,z,dx,dz] of [[-w/2,-d/2,w,0],[w/2,-d/2,0,d],
    [w/2,d/2,-w,0],[-w/2,d/2,0,-d]]){
    const len=Math.hypot(dx,dz),bays=Math.round(len/1.5),cols=bays*56;
    const start=verts.length/3,first=bands.length/3;
    for(let i=0;i<=cols;i++){
      const u=i/cols,arc=Math.abs(Math.sin(Math.PI*bays*u));
      for(let j=0;j<=12;j++){
        const v=j/12;
        const y=-.012-v*(.067+.266*arc**.85);
        const flounce=.007+v*.025+arc*(.027+.015*Math.sin(5*Math.PI*v+.65*arc))*Math.sin(Math.PI*v);
        const px=x+dx*u+dz/len*flounce,pz=z+dz*u-dx/len*flounce;
        verts.push(px,y,pz);uv.push(u*len/.24,-y/.24);
        if(i && j){const k=start+i*13+j;faces.push(k-14,k-1,k,k-14,k,k-13);}
        if(j===12){
          for(const offset of [0,.008])bands.push(px+dz/len*.001,y+offset,pz-dx/len*.001);
          if(i){const k=first+i*2;bandFaces.push(k-2,k,k+1,k-2,k+1,k-1);}
        }
      }
    }
  }
  function sheet(name,pts,indices,mat,tex){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    if(tex)geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    geo.setIndex(indices);geo.computeVertexNormals();ornament(parent,name,geo,mat);
  }
  sheet('Bias-cut damask swags',verts,faces,buffetDamask,uv);
  const silk=finish(0xbda477,.68,.13);silk.side=T.DoubleSide;
  sheet('Champagne silk binding',bands,bandFaces,silk);
}

function icingGarlands(radius,height) {
  const points=[];
  for(let i=0;i<=160;i++){
    const a=turn*i/160,loop=.5-.5*Math.cos(10*a);
    points.push(new T.Vector3((radius+.0015)*Math.cos(a),height*(.79-.24*loop),(radius+.0015)*Math.sin(a)));
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(points),200,.005,6);
}

function blossom() {
  const petals = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 9-layer*2, radius = 1-layer*.26;
    for (let i = 0; i < count; i++) {
      const petal = new T.PlaneGeometry(1,1,8,8), points = petal.attributes.position;
      for (let j = 0; j < points.count; j++) {
        const u = 2*points.getX(j), v = points.getY(j)+.5;
        const edge = Math.sin(v*Math.PI*.91)**.65;
        points.setXYZ(j, u*edge*.39*radius, (.05+.95*v)*radius,
          .12*layer + (.24*Math.sin(v*Math.PI)+.21*u*u*v-.14*v*v)*radius);
      }
      petal.rotateZ(turn*(i+.37*layer)/count);
      petal.computeVertexNormals(); petals.push(petal);
    }
  }
  return mergeGeometries(petals);
}
const sugarFlower = blossom();
const bead = new T.SphereGeometry(1,10,8);

// A berry is one draw, with overlapping drupelets wrapped around the hollow.
const raspberrySkin=mergeGeometries(Array.from({length:32},(_,i)=>{
  const y=(i+.5)/32*2-1,r=Math.sqrt(1-y*y),a=i*2.39996;
  return bead.clone().scale(.24,.235,.24).translate(.85*r*Math.cos(a),.82*y,.85*r*Math.sin(a));
}));

// Crimped pastry and the rough baked "foot" sit on the portion itself, so
// the rim, air pockets and filling all travel with a picked or plated sweet.
function pastryEdge(profile,flutes,rough){
  const g=turned(profile,96),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x);
    const scallop=Math.cos(flutes*a);
    const d=rough?.012*Math.cos(7*a)+.016*scallop:.037*scallop;
    p.setXYZ(i,x*(1+d),p.getY(i)+.0018*scallop,z*(1+d));
  }
  g.computeVertexNormals();return g;
}
const tartRim=pastryEdge([[.092,.054],[.096,.061],[.095,.069],[.091,.072],[.087,.069]],18,false);
const bakedFoot=pastryEdge([[.088,.014],[.092,.017],[.093,.022],[.091,.026],[.089,.027]],37,true);

function pearlBorder(radius, count) {
  return mergeGeometries(Array.from({length:count}, (_, i) =>
    bead.clone().scale(.022,.023,.022).translate(radius*Math.sin(turn*i/count),0,radius*Math.cos(turn*i/count))));
}

function pedestal(parent, x, z, radius, height) {
  const profile = [[0,0],[radius*.52,0],[radius*.57,.017],[radius*.54,.035],
    [.10,.065],[.057,height*.45],[.082,height*.70],[.09,height-.07],
    [radius*.86,height-.034],[radius,height-.015],[radius,height],[0,height]];
  mesh(parent,'Dessert cut glass pedestal',turned(profile),glass,x,0,z);
  const rim = mesh(parent,'Dessert polished stand rim',new T.TorusGeometry(radius,.009,8,64),silver,x,height,z);
  rim.rotation.x = Math.PI/2;
}

function flower(parent, x, y, z, size, angle) {
  const bloom = mesh(parent,'Dessert sugar peony',sugarFlower,icing,x,y,z);
  bloom.scale.setScalar(size); bloom.rotation.y = angle;
  const center = mesh(bloom,'Dessert pearl center',bead,pearl,0,0,.31);
  center.scale.setScalar(.13);
}

// A closed wedge exposes the cake crumb and filling when removed from the tier.
function slice(radius, height, angle) {
  const shape = new T.Shape();
  shape.moveTo(0,0);
  shape.absarc(0,0,radius,-angle/2,angle/2,false);
  shape.lineTo(0,0);
  const geometry = new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:16});
  geometry.rotateX(-Math.PI/2);
  geometry.translate(-radius*.56,0,0);
  return geometry;
}

export function installDessertDetail(root, register, take) {
  finishBanquet(root);
  const body = root.getObjectByName('Dessert station body');
  if (!body) return [];
  const old = [];
  root.traverse(o => {
    if (/^Dessert (?:\d+ \d+$|topping |shelf |station sign$)/.test(o.name)) old.push(o);
  });
  old.forEach(o => o.removeFromParent());
  const original = new T.Box3().setFromObject(body);
  const center = original.getCenter(new T.Vector3());
  const size = original.getSize(new T.Vector3());
  const height = 1.04, width = size.x, depth = 1.52;
  body.scale.y *= height/size.y; body.scale.z *= depth/size.z;
  body.position.y += (height-size.y)/2;
  body.position.z -= (depth-size.z)/2;
  const top = new T.Group();
  top.name = 'Dessert linen buffet';
  top.position.copy(root.worldToLocal(center.set(center.x,original.min.y+height,original.max.z-depth/2)));
  root.add(top);
  // Keep the serving surface, cabinet collider and station action together.
  // The imported end chair at table seven extends west to x = -6.01.
  top.attach(body);
  top.position.x -= 1;
  top.position.z -= .44;
  const topGeo=new T.BoxGeometry(width+.025,.025,depth+.025);
  const {position,uv}=topGeo.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/.24,position.getZ(i)/.24);
  mesh(top,'Dessert damask linen top',topGeo,buffetDamask,0,-.009);
  mesh(top,'Dessert gathered linen',skirt(width+.025,depth+.025,height-.025),buffetDamask);
  buffetValance(top,width+.027,depth+.027);
  const portions = [];
  function portion(item, row, column, label) {
    item.name = 'Dessert '+row+' '+column;
    item.userData.dessertLabel = label;
    portions.push(item);
    register(item,'拿'+label,()=>take(root,item),3.5);
  }

  const cakeZ = .12, platter = .17;
  pedestal(top,0,cakeZ,.57,platter);
  let base = platter;
  for (const [r,h] of [[.47,.29],[.355,.24]]) {
    const tier=mesh(top,'Dessert ivory fondant tier',turned([[0,0],[r-.018,0],[r,.018],
      [r,h-.025],[r-.008,h-.008],[r-.026,h],[0,h]]),icing,0,base,cakeZ);
    ornament(tier,'Hand-piped shell garlands',icingGarlands(r,h),icing);
    mesh(top,'Dessert piped pearl border',pearlBorder(r,Math.floor(turn*r/.044)),pearl,0,base+.025,cakeZ);
    for (const a of [2.6,3.14,3.7]) {
      flower(top,(r-.006)*Math.sin(a),base+h*.53,cakeZ+(r-.006)*Math.cos(a),h*.54,a);
    }
    base += h;
  }
  const radius = .24, arc = turn/5-.012;
  for (let i=0;i<5;i++) {
    const a = turn*i/5, offset = radius*.56;
    const wedge = mesh(top,'',slice(radius,.105,arc),crust,offset*Math.cos(a),base,cakeZ-offset*Math.sin(a));
    wedge.rotation.y = a;
    mesh(wedge,'Dessert raspberry filling',slice(radius,.013,arc),raspberry,0,.105);
    mesh(wedge,'Dessert upper sponge',slice(radius,.022,arc),crust,0,.118);
    mesh(wedge,'Dessert fondant cap',slice(radius,.042,arc),icing,0,.14);
    const coat = new T.CylinderGeometry(radius+.001,radius+.001,.14,24,1,true,Math.PI/2-arc/2,arc);
    mesh(wedge,'Dessert rolled fondant',coat,icing,-offset,.07);
    const bloom = mesh(wedge,'Dessert sugar blossom',sugarFlower,icing,0,.184);
    bloom.rotation.x=-Math.PI/2; bloom.scale.setScalar(.075);
    portion(wedge,2,i,'花瓣蛋糕');
  }

  for (const side of [-1,1]) {
    const x = side*1.47, z = .26, standHeight = side<0?.32:.44;
    pedestal(top,x,z,.455,standHeight);
    const tray = mesh(top,'Dessert oval silver tray',turned([[0,0],[.48,0],[.53,.025],
      [.54,.048],[.523,.052],[.48,.022],[0,.022]]),silver,x,0,-.47);
    tray.scale.set(1.25,1,.48);
    const row = side<0?0:1;
    for (let i=0;i<5;i++) {
      const raised = i<3, px = x+(raised?(i-1)*.24:(i-3.5)*.32);
      const pz = raised ? z+(i===1?.13:-.09) : -.47;
      const y = raised ? standHeight : .022;
      if (side<0 && raised) {
        const tart = mesh(top,'',turned([[0,0],[.077,0],[.095,.058],[.091,.07],[0,.07]],24),crust,px,y,pz);
        ornament(tart,'Hand-crimped tart rim',tartRim,crust);
        mesh(tart,'Dessert cream filling',turned([[0,0],[.08,0],[.07,.018],[0,.025]]),icing,0,.066);
        for (const [dx,dz] of [[-.025,0],[.025,-.014],[.008,.028]]) {
          const fruit = mesh(tart,'Dessert glazed berry',bead,raspberry,dx,.095,dz);
          fruit.scale.set(.027,.031,.027);
          ornament(fruit,'Raspberry drupelets',raspberrySkin,raspberry);
        }
        portion(tart,row,i,'树莓塔');
      } else if (side>0 && !raised) {
        const cake = mesh(top,'',new T.BoxGeometry(.20,.09,.12),crust,px,y+.045,pz);
        for (const dy of [-.017,.016,.05]) mesh(cake,'Dessert chocolate ganache',
          new T.BoxGeometry(.201,.014,.121),ganache,0,dy);
        const dot=mesh(cake,'Dessert sugar pearl',bead,pearl,0,.071);
        dot.scale.setScalar(.02);
        portion(cake,row,i,'巧克力千层');
      } else {
        const shell = side<0?blush:pistachio;
        const macaron = mesh(top,'',turned([[0,0],[.07,0],[.09,.016],[.091,.032],[.086,.037],[0,.037]]),shell,px,y,pz);
        ornament(macaron,'Ruffled almond foot',bakedFoot,shell);
        mesh(macaron,'Dessert buttercream',new T.CylinderGeometry(.083,.083,.019,32),icing,0,.044);
        mesh(macaron,'Dessert macaron crown',turned([[0,0],[.09,0],[.091,.015],[.083,.029],[.056,.041],[0,.044]]),shell,0,.051);
        portion(macaron,row,i,side<0?'玫瑰马卡龙':'开心果马卡龙');
      }
    }
  }
  // Six footed verrines fill the gap between the two low pastry trays.
  // Each glass stays on the linen when its layered dessert is lifted out.
  const cupShape = turned([[0,0],[.067,0],[.073,.009],[.055,.018],
    [.024,.026],[.024,.057],[.060,.071],[.085,.192],[.086,.200],
    [.080,.201],[.077,.191],[.053,.078],[0,.074]],32);
  const lip = new T.TorusGeometry(.083,.0035,6,32);
  const mousse = turned([[0,0],[.052,0],[.063,.051],[0,.051]],32);
  const cream = turned([[0,0],[.063,0],[.073,.043],[0,.043]],32);
  const glaze = turned([[0,0],[.073,0],[.078,.025],[.073,.029],[0,.029]],32);
  for (let i=0; i<6; i++) {
    const x = (i-2.5)*.245, z = -.605;
    const berry = i%2 === 0;
    mesh(top,'Dessert footed glass',cupShape,glass,x,.004,z);
    const rim = mesh(top,'Dessert glass lip',lip,glass,x,.203,z);
    rim.rotation.x = Math.PI/2;
    const filling = mesh(top,'',mousse,berry ? blush : ganache,x,.082,z);
    mesh(filling,'Dessert vanilla mousse',cream,icing,0,.051);
    mesh(filling,'Dessert glossy coulis',glaze,berry ? raspberry : ganache,0,.094);
    const garnish = mesh(filling,'Dessert garnish',bead,berry ? raspberry : pearl,.017,.139,-.005);
    garnish.scale.setScalar(.021);
    const wafer = mesh(filling,'Dessert almond tuile',new T.BoxGeometry(.045,.08,.006),
      crust,-.027,.151,.01);
    wafer.rotation.z = .46;
    portion(filling,3,i,berry ? '覆盆子慕斯' : '巧克力慕斯');
  }
  root.updateMatrixWorld(true);
  return portions;
}
