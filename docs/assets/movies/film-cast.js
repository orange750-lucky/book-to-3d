// Side-view ink and gouache figures. Distances are pixels in the actor's
// foot-anchored frame; animation time is seconds and phase is radians.
const ink = '#302f2c', paper = '#eadfc9', sole = '#343732';
const tau = Math.PI * 2;
const profiles = Object.create(null);
function cast(id, coat, shirt, slacks, skin, hair, cut, dress, build, nose, chin, glasses=false, beard=false) {
  profiles[id] = {coat,shirt,slacks,skin,hair,cut,dress,build,nose,chin,glasses,beard};
}
cast('mark','#677b82','#a8b1a9','#505e66','#e2ba9f','#70523e','curl','hood',.93,4,1);
cast('lecun','#414f62','#a9bccc','#545760','#d6af95','#b4a493','sweep','jacket',1.08,7,3,true);
cast('hassabis','#504759','#d4c9ba','#454750','#bc9178','#393735','recede','jacket',.98,4,0,true);
cast('bourdev','#667e74','#cbbb9a','#4c524a','#cfa68a','#514332','crop','collar',1.12,6,2,false,true);
cast('ranzato','#935e4e','#dad1bc','#48545a','#cba184','#433831','wave','collar',.96,7,1,false,true);
cast('schroepfer','#485f73','#bacbd0','#494e58','#ddb196','#80624e','part','jacket',1.13,5,4);
cast('fergus','#82754f','#c3c4aa','#444e50','#dfb498','#745644','wave','knit',.97,5,2);
cast('hinton','#716b69','#c8c1b4','#555656','#d6ac96','#bbb8ad','recede','knit',.92,9,0);
cast('zitnick','#58706d','#d3c2a8','#494c4c','#dbb299','#594939','part','jacket',1.08,6,1,true);
cast('girshick','#66617c','#bbb9c6','#4e5261','#d9ae91','#504135','curl','collar',.94,6,3,true);
cast('mitchell','#985c52','#e7cdb1','#514651','#dfb59c','#63493f','bob','jacket',.91,4,0);
cast('ng','#54697a','#c6d7d5','#414f59','#cca88a','#383934','part','collar',.96,3,2);
cast('farabet','#98734c','#ccd0c3','#515952','#cfa88d','#4b3a30','sweep','hood',1.02,6,2,false,true);
cast('guest','#6f7463','#d4c8aa','#545750','#b38b73','#493e34','crop','knit',1.02,5,2);

const tints = new Map();
function tint(hex, amount) {
  const key=hex+amount;
  if(!tints.has(key)){
    const n=parseInt(hex.slice(1),16);
    const rgb=[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v+(amount>0?255-v:v)*amount));
    tints.set(key,'rgb('+rgb.join(',')+')');
  }
  return tints.get(key);
}
function paint(c,fill,stroke,width) {
  if(fill){ c.fillStyle=fill; c.fill(); }
  if(stroke){ c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}
// Cache fixed drawings as native paths. Moving contours are drawn directly.
const paths=new Map();
function draw(c,d,fill,stroke=ink,width=1.35) {
  let p=paths.get(d);
  if(!p){p=new Path2D(d);paths.set(d,p);}
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
}
function oval(c,x,y,rx,ry,fill,stroke=null,width=1) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);paint(c,fill,stroke,width);
}
function line(c,x,y,X,Y,color=ink,width=1) {
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);paint(c,null,color,width);
}
const mix=(a,b,k)=>a+(b-a)*k;
function joint(a,b,upper,lower,bend) {
  const dx=b[0]-a[0],dy=b[1]-a[1],distance=Math.hypot(dx,dy)||1;
  const d=Math.min(upper+lower-.01,Math.max(Math.abs(upper-lower)+.01,distance));
  const x=(upper*upper-lower*lower+d*d)/(2*d);
  const y=bend*Math.sqrt(Math.max(0,upper*upper-x*x));
  return [a[0]+(dx*x-dy*y)/distance,a[1]+(dy*x+dx*y)/distance];
}
function side(a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
  return [-dy/d,dx/d];
}
// A continuous tapered silhouette wraps the bent joint. The narrow fold
// across the inside of the bend gives the elbow or knee a drawn crease.
function limb(c,a,b,e,widths,fill,fold) {
  const n=side(a,b), m=side(b,e);
  const mid=[n[0]+m[0],n[1]+m[1]], len=Math.hypot(...mid)||1;
  mid[0]/=len;mid[1]/=len;
  const [wa,wb,we]=widths;
  function edge(s) {
    const A=[a[0]+s*n[0]*wa,a[1]+s*n[1]*wa];
    const B=[b[0]+s*mid[0]*wb,b[1]+s*mid[1]*wb];
    const E=[e[0]+s*m[0]*we,e[1]+s*m[1]*we];
    return [A,B,E];
  }
  const [A,B,E]=edge(1), [D,F,G]=edge(-1);
  c.beginPath();c.moveTo(...A);
  c.quadraticCurveTo(mix(A[0],B[0],.6)+n[0]*2,mix(A[1],B[1],.6)+n[1]*2,...B);
  c.quadraticCurveTo(mix(B[0],E[0],.42)+m[0]*2,mix(B[1],E[1],.42)+m[1]*2,...E);
  c.lineTo(...G);c.quadraticCurveTo(mix(G[0],F[0],.55)-m[0]*2,mix(G[1],F[1],.55)-m[1]*2,...F);
  c.quadraticCurveTo(mix(F[0],D[0],.45)-n[0]*2,mix(F[1],D[1],.45)-n[1]*2,...D);
  c.quadraticCurveTo(a[0]-2*(b[0]-a[0])*.06,a[1]-2*(b[1]-a[1])*.06,...A);
  paint(c,fill,ink,1.45);
  line(c,F[0],F[1],b[0]+m[0]*2,b[1]+m[1]*2,fold,1);
  line(c,E[0],E[1],G[0]+(b[0]-e[0])*.04,G[1]+(b[1]-e[1])*.04,fold,1.25);
}
function shoe(c,x,y,pitch,near) {
  c.save();c.translate(x,y);c.rotate(pitch);
  draw(c,'M-8 -4 Q-2 -2 6 -6 Q8 -1 13 0 L24 4 Q29 5 28 9 Q20 12 5 10 L-9 10 Q-12 7 -8 -4Z',near?'#594c42':'#453e38');
  draw(c,'M-10 7 Q1 9 10 8 Q21 10 28 6 L28 10 Q22 12 6 11 L-10 11Z',sole,ink,1);
  draw(c,'M3 -2 L10 2 M6 -3 L13 1 M16 4 Q20 4 23 6',null,'#ad9983',.9);
  c.restore();
}
function leg(c,p,hip,foot,near,pitch,planted) {
  // A standing support knee flexes about 6 degrees; the trailing knee
  // relaxes to 11. Fit the lengths to the hip-to-ankle chord so breathing
  // doesn't turn into a squat. Strides and seated poses use their own IK.
  const span=Math.hypot(foot[0]-hip[0],foot[1]-hip[1]);
  const reach=planted ? span/(143*Math.cos((near?3:5.5)*Math.PI/180)) : 1;
  const knee=joint(hip,foot,72*reach,71*reach,-1);
  limb(c,hip,knee,foot,[15*p.build,11.5,7.6],near?p.slacks:tint(p.slacks,-.23),ink);
  line(c,knee[0]-2,knee[1]+9,foot[0]-2,foot[1]-11,tint(p.slacks,.17),.9);
  shoe(c,...foot,pitch,near);
}

const haircuts={
  curl:'M-18 -27 Q-25 -35 -22 -43 Q-26 -50 -20 -53 Q-22 -59 -15 -60 Q-14 -67 -7 -65 Q-2 -72 5 -67 Q11 -70 15 -64 Q23 -65 22 -58 Q26 -54 20 -51 Q16 -48 12 -52 Q8 -49 5 -53 Q0 -49 -3 -44 L-6 -34 L-12 -37Z',
  wave:'M-19 -23 Q-26 -29 -22 -38 Q-29 -47 -21 -54 Q-22 -66 -6 -66 Q6 -73 22 -61 Q27 -56 20 -50 Q16 -57 9 -53 Q2 -46 -5 -48 L-7 -35 L-13 -37Z',
  sweep:'M-19 -24 Q-29 -38 -22 -52 Q-21 -62 -11 -66 Q3 -73 18 -66 L26 -67 Q23 -58 13 -55 Q5 -54 -2 -48 L-7 -36 L-12 -38Z',
  part:'M-18 -25 Q-24 -33 -21 -50 Q-18 -65 -4 -66 Q13 -70 23 -60 L21 -55 Q12 -57 5 -54 L-5 -47 L-7 -34 L-12 -38Z',
  crop:'M-18 -27 Q-25 -39 -20 -53 Q-15 -65 -1 -65 Q14 -67 21 -58 L21 -54 Q11 -57 2 -51 L-6 -44 L-8 -34 L-13 -37Z',
  recede:'M-17 -25 Q-25 -38 -20 -52 Q-17 -63 -7 -65 Q-1 -67 6 -65 Q-5 -62 -8 -54 Q-12 -46 -7 -42 L-8 -34 L-13 -37Z',
  bob:'M-19 -13 Q-29 -23 -24 -47 Q-23 -63 -8 -67 Q10 -72 21 -60 L23 -54 Q13 -58 4 -48 Q-3 -39 -5 -28 Q-7 -17 -13 -10 L-13 -19Z'
};
function head(c,p,t,action,tilt) {
  c.save();c.rotate(tilt);
  draw(c,'M-13 -19 Q-7 -12 -12 -1 L-2 6 L12 1 Q6 -8 12 -19Z',tint(p.skin,-.12));
  c.beginPath();c.moveTo(-16,-22);c.bezierCurveTo(-29,-45,-20,-63,-4,-65);
  c.bezierCurveTo(10,-70,22,-60,21,-49);
  c.quadraticCurveTo(20,-44,20,-41);c.lineTo(23+p.nose,-33);
  c.quadraticCurveTo(25+p.nose,-30,20,-29);c.lineTo(21,-25);
  c.quadraticCurveTo(24,-23,20,-21);c.quadraticCurveTo(23+p.chin,-12,14,-11);
  c.quadraticCurveTo(-1,-10,-12,-21);c.closePath();paint(c,p.skin,ink,1.55);
  draw(c,'M-15 -34 Q-6 -39 0 -32 Q3 -26 12 -25 Q8 -19 1 -18 Q-8 -19 -15 -27Z',tint(p.skin,-.075),null);
  if(p.beard)draw(c,'M-9 -32 Q-3 -26 3 -23 Q11 -17 19 -23 Q23 -17 17 -12 Q4 -9 -6 -18Z',tint(p.hair,.17),null);
  draw(c,haircuts[p.cut],p.hair);
  draw(c,'M-19 -48 Q-16 -58 -8 -60 M-18 -44 Q-15 -51 -12 -52',null,tint(p.hair,.25),1.15);
  oval(c,-8,-34,5.3,7,p.skin,ink,1);
  draw(c,'M-11 -34 Q-8 -39 -5 -35 Q-9 -35 -8 -30',null,tint(p.skin,-.36),1);
  const blink=(t%3.53+3.53)%3.53<.13;
  const emph=action==='refuse'?-2:action==='listen'?1:0;
  line(c,9,-46-emph,18,-47+emph,p.hair,2.1);
  if(blink)line(c,11,-42,19,-42,ink,1.2);
  else {draw(c,'M10 -42 Q14 -45 19 -42 Q15 -39 10 -42Z',paper,ink,.85);oval(c,16.5,-42,1.45,2,ink);}
  if(p.glasses){
    draw(c,'M8 -46 Q14 -48 21 -45 L20 -39 Q16 -36 10 -39Z',null,ink,1.5);
    line(c,-5,-39,8,-45,ink,1.3);line(c,21,-44,23,-43,ink,1.2);
  }
  draw(c,'M19 -31 Q21 -33 23 -31',null,tint(p.skin,-.35),.9);
  const speech=action==='talk'||action==='toast'||action==='offer';
  if(speech && Math.sin(t*12)+.45*Math.sin(t*19)>.1){
    draw(c,'M12 -24 Q16 -23 22 -25 Q21 -18 16 -20Z','#68483e',ink,1);
    line(c,16,-23.5,20,-24,paper,.9);
  }else draw(c,action==='refuse'?'M13 -22 Q17 -25 21 -24':'M12 -24 Q16 -21 21 -24',null,'#724d43',1.25);
  if(p.cut==='recede')draw(c,'M8 -51 Q13 -53 18 -51 M5 -36 L8 -37',null,tint(p.skin,-.18),.85);
  c.restore();
}

function body(c,p) {
  c.save();c.scale(p.build,1);
  draw(c,'M-11 -119 Q-27 -118 -29 -98 Q-30 -76 -25 -54 L-26 -19 Q-29 -11 -25 -3 Q-9 4 17 -2 L19 -12 Q14 -43 22 -71 Q28 -95 15 -111 L5 -119Z',p.coat);
  draw(c,'M-26 -99 Q-22 -88 -19 -65 Q-17 -38 -22 -19 L-20 -5 L-25 -4 Q-28 -16 -25 -31Z',tint(p.coat,-.18),null);
  if(p.dress==='jacket'){
    draw(c,'M-6 -116 L7 -119 L17 -109 L7 -57Z',p.shirt);
    draw(c,'M-12 -119 L-1 -117 L8 -65 L-8 -90 L-4 -96 L-14 -100Z',tint(p.coat,.14));
    draw(c,'M13 -116 L20 -105 L15 -97 L18 -94 L8 -64Z',tint(p.coat,.12));
    draw(c,'M8 -63 Q5 -34 1 -8 M-19 -32 L-5 -34',null,ink,1.25);
    oval(c,6,-52,1.7,1.7,ink);oval(c,4,-36,1.6,1.6,ink);
  }else if(p.dress==='hood'){
    draw(c,'M-13 -121 Q-31 -124 -35 -103 Q-30 -101 -20 -105 Q-9 -102 5 -116Z',tint(p.coat,-.12));
    draw(c,'M-11 -116 Q-1 -108 10 -117 L14 -111 Q3 -104 -9 -111Z',p.shirt);
    draw(c,'M5 -109 L5 -91 M10 -108 L13 -94 M-17 -35 Q-9 -28 1 -33 L12 -39',null,tint(p.coat,.45),1.4);
  }else if(p.dress==='collar'){
    draw(c,'M-11 -119 L0 -115 L7 -123 L15 -115 L10 -105 L3 -111 L-3 -106Z',p.shirt);
    draw(c,'M5 -109 Q12 -72 8 -11 M-15 -74 L-5 -75 L-5 -63 Q-10 -59 -15 -62Z',null,tint(p.coat,-.30),1);
    for(let y=-98;y<-22;y+=18)oval(c,8,y,1.3,1.3,p.shirt);
  }else{
    draw(c,'M-12 -120 L-2 -123 L6 -118 L12 -123 L16 -114 L6 -102Z',p.shirt);
    draw(c,'M-14 -116 L6 -98 L16 -114',null,tint(p.coat,-.32),2.4);
  }
  draw(c,'M-21 -13 Q-11 -9 -2 -12 M10 -18 L15 -23 M-25 -5 Q-9 0 16 -5',null,tint(p.coat,-.30),1.1);
  c.restore();
}

function hand(c,x,y,angle,shape,skin) {
  c.save();c.translate(x,y);c.rotate(angle);
  const hands={
    open:'M-3 -4 Q2 -7 8 -6 L17 -10 Q20 -11 19 -8 L13 -4 L23 -5 Q26 -4 23 -2 L16 1 Q13 5 8 6 L-2 5Z',
    point:'M-3 -4 Q2 -7 8 -6 L24 -7 Q27 -6 24 -4 L12 -2 Q16 -1 14 3 L9 6 L1 5 L-3 3Z',
    fist:'M-4 -4 Q1 -7 7 -7 L13 -5 L15 -1 Q15 4 11 6 L3 7 L-3 4Z',
    pinch:'M-3 -4 Q1 -7 6 -5 L12 -8 Q16 -8 15 -5 L11 -2 Q18 -4 18 -1 L14 3 L8 6 L0 5Z'
  };
  draw(c,hands[shape],skin);
  draw(c,shape==='fist'?'M6 -4 L10 -2 M8 0 L12 1':'M3 1 Q6 -2 11 -2 M9 3 L14 1',null,tint(skin,-.29),.95);
  c.restore();
}
function prop(c,x,y,action) {
  c.save();c.translate(x,y);
  if(action==='toast'){
    draw(c,'M10 3 L10 -15 Q-1 -20 1 -34 L20 -34 Q22 -20 12 -15 L12 3 L19 5 L4 5Z','#d8e5d7',ink,1.2);
    draw(c,'M2 -27 Q11 -25 19 -28 Q19 -20 11 -17 Q4 -20 2 -27Z','#c99a59',null);
    line(c,4,-32,5,-28,'#fff4d8',1.35);
  }else if(action==='write'){
    draw(c,'M5 8 L15 -22 L18 -21 L8 9 L5 13Z','#c49655',ink,.9);
    draw(c,'M5 8 L8 9 L5 13Z',ink,null);
  }else if(action==='offer'){
    draw(c,'M5 -1 L49 -9 L68 -1 L23 10Z','#f0e4ca');
    draw(c,'M23 0 L44 -4 M30 2 L50 -2',null,'#a29780',.9);
  }else if(action==='carry'){
    draw(c,'M-9 17 Q-9 -2 4 -3 Q16 -3 16 17 L12 17 Q12 1 4 1 Q-4 1 -4 17Z','#725640');
    draw(c,'M-22 15 L25 13 Q30 14 30 20 L31 48 L-24 50 L-26 21Z','#966c48');
    draw(c,'M-25 18 L29 16 L25 32 Q2 38 -21 32Z','#a37b55');
    draw(c,'M1 31 L8 31 L8 38 L1 38Z','#c6a369');
  }
  c.restore();
}

// Targets relative to the pelvis, paired with wrist rotation in screen space.
// The near and far hands have different beats so gestures lead and follow.
function gesture(action,t,p,near,seated) {
  const s=Math.sin(t), beat=Math.sin(3*t+(near?0:.75)), quick=Math.sin(9*t+(near?0:2.2));
  const idle=near?[10+2*s,-15+1.5*beat,1.24,'open']:[-15,-22,1.48,'open'];
  switch(action){
    case 'walk': return [6+(near?-1:1)*33*s,-12-9*Math.abs(s),1.22+.24*s,'fist'];
    case 'toast':return near?[48+3*beat,-117-8*p-3*s,-.18,'pinch']:idle;
    case 'talk':return near?[52+10*beat,-76-11*s,-.34-.3*beat,'open']:[30+5*s,-56+7*beat,.10,'open'];
    case 'offer':return near?[66+10*p+3*beat,-62-2*s,-.1,'pinch']:[17,-47+2*s,.35,'open'];
    case 'refuse':return near?[41-4*beat,-88-5*s,-1.15,'open']:[22,-65,-1.02,'open'];
    case 'write':return near?[51+4*quick,-44+2*Math.sin(14*t),-.26,'pinch']:[35,-34,.02,'open'];
    case 'point':return near?[78+6*p,-103-5*s,-.14,'point']:idle;
    case 'type':return [near?54:67,-42+4*quick+(near?0:-4),.26+.08*quick,'open'];
    case 'carry':return near?[11+4*s,-2,1.22,'fist']:[-12-17*s,-20,1.2,'open'];
    case 'knock':return near?[55+8*quick,-111+4*quick,-.45,'fist']:idle;
    case 'shake':return near?[70+4*p,-63+7*Math.sin(7*t),-.12,'open']:idle;
    case 'nod':return seated?[near?48:28,-14+1.5*s,.32,'open']:idle;
    case 'bend':return near?[56+5*beat,-8+4*s,.95,'open']:[19,-10,1.09,'open'];
    case 'applaud':{
      const gap=(1-Math.cos(7*t))*.5;
      return near?[49-15*gap,-80+10*gap,-1.02,'open']:[52+15*gap,-84-8*gap,-1.18,'open'];
    }
    default:return seated?[near?48:33,-14+2*s,.28,'open']:idle;
  }
}
function arm(c,p,action,t,progress,near,seated) {
  const start=[near?-11:12,-104+(near?1:0)];
  const [x,y,angle,shape]=gesture(action,t,progress,near,seated);
  // Limit extension at the shoulder, leaving a slight natural elbow break.
  const dx=x-start[0],dy=y-start[1],k=Math.min(1,101/(Math.hypot(dx,dy)||1));
  const wrist=[start[0]+dx*k,start[1]+dy*k];
  const elbow=joint(start,wrist,52,50,1);
  const cloth=near?p.coat:tint(p.coat,-.22);
  limb(c,start,elbow,wrist,[11*p.build,8.6,5.4],cloth,tint(p.coat,-.38));
  const normal=side(elbow,wrist);
  line(c,wrist[0]+normal[0]*5,wrist[1]+normal[1]*5,wrist[0]-normal[0]*5,wrist[1]-normal[1]*5,p.shirt,2.8);
  if(near)prop(c,...wrist,action);
  hand(c,...wrist,angle,shape,near?p.skin:tint(p.skin,-.12));
}

/** Draw one figure with its feet anchored at (x,y). Walk displacement and
 * camera projection belong to the caller. Seated figures use the same floor. */
export function actor(c,{id,x,y,scale=1,face=1,action='listen',time=0,progress=0,seated=false,phase=0}) {
  const p=profiles[id]||profiles.guest;
  const t=time+phase, gait=time*4.8+phase, stride=Math.sin(gait);
  const walking=!seated && (action==='walk'||action==='carry');
  const breath=Math.sin(2.1*time+phase);
  const hipY=seated?-93: -151+(walking?3*Math.cos(2*gait):1.1*breath);
  const lean=action==='bend'?.60+.12*Math.sin(1.7*t):
    action==='write'||action==='type'?.13+.014*breath:
    action==='refuse'?-.09:walking?.065:.015*breath;
  const nod=action==='nod'?.13*Math.sin(4*t):action==='listen'?.035*Math.sin(2*t):
    action==='talk'?.06*Math.sin(3*t):action==='write'||action==='type'?.19:0;
  c.save();
  try {
    c.translate(x,y);c.scale((face<0?-1:1)*scale,scale);
    c.lineJoin='round';c.lineCap='round';
    for(const near of [false,true]){
      const step=near?stride:-stride;
      const lift=walking?Math.max(0,Math.cos(gait)*(near?1:-1)):0;
      const ankleX=seated?(near?57:77):walking?step*34+(near?1:-5):(near?10:-17);
      const ankleY=-11-lift*17;
      leg(c,p,[near?-5:4,hipY], [ankleX,ankleY],near,walking?lift*.20:0,!seated&&!walking);
    }
    c.translate(0,hipY);c.rotate(lean);
    const motion=walking?gait:t;
    const beat=Math.max(0,Math.min(1,progress));
    arm(c,p,action,motion,beat,false,seated);
    body(c,p);
    c.save();c.translate(0,-121);head(c,p,t,action,nod-.23*lean);c.restore();
    arm(c,p,action,motion,beat,true,seated);
  } finally {c.restore();}
}
