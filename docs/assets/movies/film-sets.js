// Painted plates in stage coordinates. Time is in seconds, as in drawFrame.
// Draw rear, then cast at baseline 615, then front with the same time.
const W = 1280, H = 720, turn = Math.PI * 2;
const ink = '#263638', walnut = '#614337', honey = '#dbaa70', cream = '#eee0ba';
const rect = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x,y,w,h); };

function polygon(c, color, ...points) {
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for (let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath(); c.fillStyle=color; c.fill();
}
function line(c, color, width, ...points) {
  c.beginPath(); c.moveTo(points[0],points[1]);
  for (let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
  c.lineWidth=width; c.strokeStyle=color; c.stroke();
}
function oval(c,x,y,rx,ry,color,angle=0) {
  c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,turn); c.fillStyle=color; c.fill();
}
function wash(c,x,y,w,h,top,bottom) {
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,top); g.addColorStop(1,bottom); rect(c,x,y,w,h,g);
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,'#ffdc9d00');
  rect(c,x-r,y-r,2*r,2*r,g);
}
function inset(c,x,y,w,h,draw) {
  c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
  c.translate(x,y); draw(); c.restore();
}
function hash(i) { const n=Math.sin(i*78.233+1.241)*43758.5453; return n-Math.floor(n); }

const palettes = {
  banquet:['#474746','#976c51','#966e53','#463a38'],
  office:['#647a74','#b4ad90','#a2997e','#595b54'],
  cafe:['#af7961','#e1c19a','#ccac8b','#876651'],
  aquarium:['#526f76','#a4bdb2','#92a89b','#536c69'],
  dinner:['#665b4e','#b18961','#96775d','#433938'],
  lab:['#656e70','#a3aca0','#8e9690','#525c60'],
  stage:['#34444b','#52686a','#a77e58','#544442'],
  university:['#887a67','#beab87','#ad9474','#605348'],
  baidu:['#638087','#b5c3b5','#b2b4a2','#677f7d']
};
function floor(c,name) {
  const [top,wall,far,near]=palettes[name];
  wash(c,-32,0,W+64,506,top,wall);
  wash(c,-32,504,W+64,230,far,near);
  rect(c,-32,494,W+64,10,'#28333075');
  for(let j=-5;j<=5;j++) {
    const x=628+j*124;
    line(c,'#27303223',1,x,505,628+j*320,725);
  }
  for(const y of [531,586,684]) line(c,'#eedabb20',1,0,y,W,y);
}
function pine(c,x,y,h,color) {
  polygon(c,color,x,y-h,x+h*.16,y-h*.53,x+h*.08,y-h*.56,x+h*.24,y-h*.23,
    x+h*.13,y-h*.27,x+h*.31,y,x-h*.29,y,x-h*.13,y-h*.34,x-h*.20,y-h*.29,
    x-h*.07,y-h*.62,x-h*.14,y-h*.58);
}
// All exterior movement is clipped to the opening, with slower distant ridges.
function landscape(c,w,h,view,t) {
  const evening=view==='lake'||view==='garden', lake=view==='lake';
  wash(c,-20,0,w+40,h,evening?'#708891':'#91b0b0',evening?'#efb787':'#e2d2ab');
  const drift=Math.sin(t*.17)*5;
  c.save(); c.translate(drift*.38,0);
  oval(c,w*.73,h*.32,evening?22:15,evening?22:15,'#fbe8b8');
  if(lake || view==='garden') {
    polygon(c,'#849899',-25,h*.67,w*.13,h*.44,w*.23,h*.55,w*.38,h*.32,w*.53,h*.59,
      w*.67,h*.40,w*.78,h*.52,w+24,h*.28,w+24,h,-25,h);
    if(lake){
      polygon(c,'#c2c5b5',w*.26,h*.50,w*.38,h*.32,w*.44,h*.43,w*.38,h*.39,w*.36,h*.43,w*.35,h*.41);
      wash(c,-24,h*.68,w+48,h*.32,'#bbc7b4','#719498');
      for(let i=0;i<21;i++)rect(c,hash(i)*w,h*(.72+.26*hash(i+24)),8+hash(i+8)*40,1,'#f9d6a480');
    }
  } else {
    for(let row=0;row<2;row++)for(let i=-1;i<15;i++) {
      const width=w/12, x=i*width+row*width*.35, y=h*(.21+hash(i+row*35)*.44+row*.13);
      rect(c,x,y,width-3,h-y,row?'#788e8b':'#99aaa1');
      if(row && i%2===0)for(let j=0;j<4;j++)rect(c,x+6,y+8+j*10,width-13,2,'#b8bcaa');
    }
  }
  c.restore();
  c.save(); c.translate(drift,0);
  if(lake || view==='garden'){
    for(let i=-1;i<20;i++){
      const x=i*w/17, tall=(.09+.25*hash(i+9))*h;
      if(lake)pine(c,x,h,tall,'#435e62');
      else {line(c,'#586961',3,x,h,x+5,h-tall);oval(c,x+7,h-tall,15+tall*.17,12+tall*.12,'#657c70',-.32);}
    }
  }
  c.restore();
}
function windowBay(c,x,y,w,h,view,t,divisions=3){
  rect(c,x-6,y-6,w+12,h+15,'#3b4140');
  inset(c,x,y,w,h,()=>landscape(c,w,h,view,t));
  for(let i=1;i<divisions;i++)rect(c,x+w*i/divisions-3,y,6,h,'#475351');
  rect(c,x,y+h*.23,w,4,'#58645e'); rect(c,x-10,y+h+6,w+20,5,'#c0a684');
}
function pendant(c,x,y,r){
  line(c,ink,2,x,-8,x,y);
  rect(c,x-4,y-4,8,10,walnut);
  glow(c,x,y+15,r*2.7,'#ffd28445');
  polygon(c,ink,x-5,y,x+5,y,x+r,y+16,x-r,y+16);
  oval(c,x,y+16,r,3,'#f7d693');
}
function plant(c,x,y,s,dark=false) {
  c.save(); c.translate(x,y); c.scale(s,s);
  for(let i=0;i<9;i++){
    const a=(i-4)*.26, dx=Math.sin(a)*(42+hash(i)*30), dy=-52-Math.cos(a)*43+14*hash(i+3);
    line(c,dark?'#263e3b':'#55685a',2,0,-7,dx*.42,dy*.68,dx,dy);
    oval(c,dx*.85,dy+7,7,24,dark?'#304743':i%2?'#597662':'#84907a',a*.95);
  }
  polygon(c,dark?'#443e39':'#995e49',-19,-22,19,-22,13,6,-12,6);
  c.restore();
}
function glass(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  polygon(c,'#cbdfd277',-9,-32,9,-32,7,-18,0,-13,-7,-18);
  line(c,'#eff0cf',1.6,-9,-32,-7,-19,0,-13,0,-2);
  line(c,'#e4d6b7',1.5,-5,0,6,0);c.restore();
}
function banquet(c,t){
  windowBay(c,144,91,988,304,'lake',t,6);
  for(const x of [3,80,1190,1258])rect(c,x,85,9,402,'#634c40');
  for(const x of [-45,355,762,1168]){
    polygon(c,'#463d38',x,-8,x+37,-8,x+159,91,x+134,101);
    line(c,'#bb9468',3,x+132,99,x+160,91);
  }
  rect(c,-20,86,1320,11,'#5b463a');
  pendant(c,183,146,23); pendant(c,1094,146,23);
  // A service credenza, with stemware catching the last light from the lake.
  rect(c,6,421,235,61,walnut);rect(c,0,415,251,8,honey);
  for(let i=0;i<6;i++)glass(c,34+i*28,415,.65);
  oval(c,194,408,28,7,'#b3b7a8');oval(c,194,406,24,3,'#f3d7a5');
  polygon(c,'#f1bf7a32',208,507,391,507,185,681,-30,681);
}
function monitor(c,x,y,s,lit=true){
  c.save();c.translate(x,y);c.scale(s,s);
  rect(c,-27,-44,54,35,'#35484a');rect(c,-24,-41,48,28,lit?'#9eafa3':'#617574');
  if(lit){rect(c,-20,-36,19,2,'#edf0d0');for(let i=0;i<3;i++)rect(c,-20,-30+i*4,12+hash(i)*25,1,'#607779');}
  rect(c,-2,-9,4,7,'#55605c');rect(c,-11,-2,22,2,'#35484a');c.restore();
}
function workstation(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,s);
  polygon(c,'#ad9e80',-49,-2,74,-2,92,5,-61,5);
  rect(c,-54,5,142,4,walnut);
  for(const dx of [-48,78])rect(c,dx,9,3,35,'#53635e');
  monitor(c,-14,0,.77);monitor(c,49,0,.72,false);
  c.restore();
}
function office(c,t){
  windowBay(c,55,109,688,232,'city',t,5);
  for(let y=116;y<236;y+=16){
    rect(c,56,y,686,3,'#697a73');rect(c,56,y+3,686,2,'#eedeb4aa');
  }
  rect(c,776,108,426,232,'#777d70');rect(c,785,116,408,216,'#c1b9a0');
  for(let i=0;i<9;i++) {
    const x=807+(i%5)*70,y=139+Math.floor(i/5)*79;
    rect(c,x,y,49,59,i%3?'#e7d7b5':'#bc866d');
    for(let k=0;k<4;k++)rect(c,x+7,y+12+k*7,25+k%2*9,1,'#857d70');
  }
  for(const x of [123,603,1093])workstation(c,x,434,.96);
  for(const x of [295,785]){line(c,'#545c56',2,x,0,x,52);rect(c,x-79,52,158,7,'#535e59');rect(c,x-73,59,146,3,'#eee6c7');}
  polygon(c,'#f0d3a637',35,503,285,503,584,655,220,655);
}
function cup(c,x,y,s) {
  oval(c,x,y,17*s,3*s,'#cab995');
  c.strokeStyle=cream;c.lineWidth=2*s;c.beginPath();c.arc(x+10*s,y-8*s,4*s,0,turn);c.stroke();
  polygon(c,cream,x-10*s,y-13*s,x+10*s,y-13*s,x+7*s,y-2*s,x-5*s,y-2*s);
  oval(c,x,y-13*s,10*s,2.4*s,'#5d4336');
}
function table(c,dining){
  const x=dining?627:643, y=485, w=dining?166:161;
  if(dining){for(const d of [-1,1])polygon(c,walnut,x+d*(w-25),y+4,x+d*(w-14),y+4,x+d*(w-4),593,x+d*(w-12),593);}
  else {
    rect(c,x-5,y+3,10,94,'#494c41');oval(c,x,581,49,6,'#484c43');
  }
  oval(c,x,y,w,14,'#65483d');oval(c,x,y-4,w,13,dining?'#c09770':'#e6cea8');
  if(dining){
    for(const dx of [-103,106]){oval(c,x+dx,y-5,34,4,'#f1dfba');glass(c,x+dx+33,y-10,.58);}
    rect(c,x-3,y-31,6,22,cream);oval(c,x,y-34,2,5,'#fff3b8');
    glow(c,x,y-31,60,'#f9c68439');
  }else{cup(c,x-73,y-7,.81);cup(c,x+62,y-6,.81);}
}
function cafe(c,t){
  windowBay(c,36,78,680,302,'city',t,3);
  inset(c,36,78,680,70,()=>{
    for(let i=-1;i<13;i++){
      const col=i%2?'#ad6453':'#e3c7a0';
      polygon(c,col,i*62,0,i*62+62,0,i*62+39,48,i*62-23,48);
      rect(c,i*62-23,48,62,9,col);oval(c,i*62+8,55,31,8,col);
    }
  });
  rect(c,760,177,537,174,'#b8b3a0');
  for(let j=0;j<5;j++){
    line(c,'#e1d3b9',2,760,177+j*35,1280,177+j*35);
    for(let x=760+(j%2)*34;x<1290;x+=68)rect(c,x,177+j*35,2,35,'#ded1ba');
  }
  rect(c,940,219,319,7,walnut);
  for(let i=0;i<8;i++)cup(c,960+i*38,217,.66);
  rect(c,913,365,390,82,'#769187');rect(c,905,358,395,8,walnut);
  rect(c,995,302,154,53,'#5b7370');rect(c,988,294,169,13,'#c27859');
  for(const x of [1026,1102]){oval(c,x,314,8,8,cream);line(c,ink,1,x,314,x+4,310);line(c,ink,4,x,329,x+16,331);cup(c,x,354,.55);}
  pendant(c,742,115,32);
}
function aquarium(c,t) {
  // Facebook's glass meeting room looks through two planes of glazing.
  windowBay(c,-18,91,1316,254,'city',t,9);
  for(let i=0;i<4;i++)workstation(c,90+i*342,399,.75);
  for(const [x,y] of [[166,369],[213,371],[1040,365]]) {
    oval(c,x,y-40,7,8,'#657772');
    polygon(c,'#72847e',x-7,y-33,x+7,y-33,x+13,y-4,x+4,y,x-12,y);
  }
  rect(c,0,58,1280,403,'#9cbfbd3b');
  for(const x of [-12,224,589,1004,1285]){
    line(c,'#425e62',6,x,50,x,464);
    line(c,'#d7e6cf',2,x+4,52,x+4,464);
  }
  const slide=Math.sin(t*.17)*6;
  for(const x of [28,667,1134])polygon(c,'#e0eee622',x+slide,59,x+94+slide,59,x-80+slide,459,x-158+slide,459);
  rect(c,0,50,1280,9,'#4b6161');rect(c,0,456,1280,7,'#5a7775');
  for(let i=0;i<76;i++)rect(c,i*18,297,6,3,'#dee4d085');
  line(c,'#596d69',5,1021,286,1021,329);
  polygon(c,'#d7eee036',200,505,350,505,627,719,389,719);
}
function dinner(c,t) {
  windowBay(c,508,100,507,244,'garden',t,3);
  for(const x of [479,998]) {
    polygon(c,'#9f7960',x,86,x+48,86,x+32,231,x+46,357,x-2,357,x+13,228);
    for(let j=0;j<3;j++)line(c,'#b38e70',2,x+10+j*9,91,x+15+j*4,226);
  }
  rect(c,20,214,218,188,'#5f5143'); rect(c,30,221,196,172,'#7c6851');
  for(const y of [275,335]){
    for(let i=0;i<4;i++){
      oval(c,57+i*45,y-13,13,16,i%2?'#c2baa0':'#d8c9a6');
      oval(c,57+i*45,y-13,8,11,'#a9a48c'); 
    }rect(c,26,y,207,6,'#ac8861');
  }
  glow(c,1144,334,161,'#ffc57a83');
  line(c,walnut,5,1144,319,1144,425);
  polygon(c,'#f0d2a0',1116,283,1166,283,1183,330,1099,330);
  rect(c,1076,426,166,8,walnut);for(const x of [1084,1226])rect(c,x,432,6,63,walnut);
  pendant(c,627,130,50);
}
function lab(c,t){
  windowBay(c,54,116,402,194,'city',t,3);
  rect(c,555,111,499,167,'#667875');rect(c,562,118,485,153,'#cbd0bb');
  for(let k=0;k<3;k++){
    const y=145+k*42;
    for(let i=0;i<4;i++) {
      const x=593+i*65;line(c,'#7a8980',1.4,x,y,x+60,y+(i%2?8:-7));
      oval(c,x,y,5,5,k===1?'#b87760':'#869c8b');
    }
    for(let i=0;i<5;i++)rect(c,886,y+i*3,25+hash(i+k)*45,1,'#93a293');
  }
  rect(c,19,387,1220,9,'#504c42');rect(c,26,380,1212,7,'#b49872');
  for(const x of [36,571,1210])rect(c,x,396,7,101,'#59625b');
  for(const x of [120,546,1118])monitor(c,x,379,1.12);
  for(let i=0;i<3;i++){
    const x=47+i*39;rect(c,x,408,33,77,'#394952');
    for(let j=0;j<7;j++)rect(c,x+5,418+j*5,23,2,'#72817f');
    oval(c,x+25,475,2,2,Math.sin(t*2+i)>.4?'#e2b66a':'#8c9c7e');
    line(c,'#3c494b',2,x+5,482,x+7,492,x+43,494,x+51,486);
  }
  for(let x=80;x<1300;x+=314) {
    line(c,'#546468',2,x,0,x,49);rect(c,x-75,49,150,9,'#47585b');rect(c,x-72,58,144,3,'#e9edd3');
  }
}
function stage(c,t) {
  for(let j=0;j<3;j++){
    polygon(c,['#58777c','#47666d','#39545b'][j],165,370+j*37,326,278+j*37,
      420,327+j*32,569,209+j*47,725,329+j*35,889,252+j*46,1115,370+j*28,1115,505,165,505);
  }
  for(const x of [137,1139]){
    polygon(c,'#e9c6881c',x,44,x+19,44,x+144,508,x-99,508);
    glow(c,x+11,47,54,'#f0bd705a');
  }
  for(const x of [0,1148]){
    rect(c,x,0,136,506,'#743f42');
    for(let i=0;i<7;i++){
      const k=x+i*21;
      polygon(c,i%2?'#98554d':'#613a3f',k,0,k+17,0,k+14,505,k-5,505);
    }
  }
  rect(c,0,0,1280,37,'#2d383b');
  for(let i=0;i<8;i++)line(c,'#65665c',2,140+i*128,34,204+i*128,8,268+i*128,34);
  // Empty lectern waits in the wing; the cast has the full central apron.
  polygon(c,'#735944',1006,438,1128,438,1112,533,1020,533);
  polygon(c,honey,995,428,1129,423,1140,435,1006,443);
  line(c,ink,3,1078,426,1084,405,1076,396);oval(c,1075,396,7,3,ink,.35);
  for(const x of [313,865])oval(c,x,589,162,25,'#f1c48622',-.03);
}
function university(c,t) {
  // The arch and stone reveals frame a brick courtyard beyond the stacks.
  for(let i=0;i<3;i++) {
    const x=46+i*158;
    c.save();c.beginPath();c.moveTo(x,356);c.lineTo(x,175);
    c.arc(x+66,175,66,Math.PI,turn);c.lineTo(x+132,356);c.closePath();c.clip();
    c.translate(x,100);landscape(c,132,256,'city',t);rect(c,63,0,5,260,'#66675a');rect(c,0,88,135,5,'#66675a');c.restore();
    c.strokeStyle='#cbb996';c.lineWidth=10;c.beginPath();c.arc(x+66,175,72,Math.PI,turn);c.stroke();
    rect(c,x-7,355,146,7,'#dfcaa5');
  }
  rect(c,600,101,561,202,walnut);wash(c,608,110,545,183,'#3a5350','#50635a');
  for(let j=0;j<3;j++){
    const y=159+j*39;
    line(c,'#c6cbb2',1.4,650,y+15,650,y-14);line(c,'#c6cbb2',1.4,649,y+14,722,y+14);
    for(let k=0;k<26;k++){const x=653+k*2.4;rect(c,x,y+9-18*Math.exp(-((k-14)**2)/42),2,1.5,'#dee0c2');}
    for(let k=0;k<4;k++){
      const x=786+k*67;oval(c,x,y,3.5,3.5,'#b5c9b6');
      if(k<3)line(c,'#becbb2',1,x,y,x+67,y+(j===2?-39:39));
    }
  }
  rect(c,590,301,583,6,honey);rect(c,975,297,21,4,cream);
  for(const x of [45,1150]){
    rect(c,x,388,100,97,walnut);
    for(let i=0;i<11;i++)rect(c,x+4+i*8,407+hash(i)*13,6,46-hash(i)*13,['#92907b','#ad8268','#737f73'][i%3]);
    rect(c,x+1,452,98,5,'#ae8968');
  }
  polygon(c,'#f0d09c33',54,505,338,505,676,675,215,636);
}
function baidu(c,t) {
  windowBay(c,33,75,1214,301,'city',t,8);
  // Two urban campuses, joined by a trans-Pacific route etched into glass.
  rect(c,445,127,397,160,'#526e72');rect(c,450,132,387,150,'#718f90');
  inset(c,450,132,387,150,()=>{
    for(let i=1;i<7;i++)line(c,'#c1cabb42',1,i*58,0,i*58,150);
    for(let y=28;y<150;y+=31)line(c,'#c1cabb42',1,0,y,387,y);
    polygon(c,'#c4c6a5',0,12,54,12,87,24,91,39,127,49,106,70,89,69,77,95,60,88,56,112,35,90,0,94);
    polygon(c,'#c4c6a5',284,0,387,0,387,119,359,96,343,102,318,83,300,79,295,62,273,37,258,31);
    c.beginPath();c.moveTo(87,56);c.quadraticCurveTo(185,-6,304,68);c.strokeStyle='#f2cf91';c.lineWidth=2;c.stroke();
    for(const [x,y] of [[87,56],[304,68]]){oval(c,x,y,5,5,'#ba7460');oval(c,x,y,2,2,cream);}
  });
  for(const x of [94,1079])workstation(c,x,436,1.15);
  plant(c,1210,485,.94);
  polygon(c,'#d8e4cf39',911,505,1094,505,705,718,433,718);
}
const scenes={banquet,office,cafe,aquarium,dinner,lab,stage,university,baidu};

// Fixed to the cast marks: these practicals must stay registered while the
// camera pushes in. Only distant scenery and the extreme corners drift.
const seating = {
  cafe:[[460,1],[826,-1]],
  dinner:[[440,1],[815,-1]],
  office:[[420,1]],
  lab:[[451,1]],
  baidu:[[845,-1]]
};
function chair(c,x,face,style){
  c.save();c.translate(x,522);c.scale(face,1);
  const dining=style==='cafe'||style==='dinner';
  oval(c,2,91,52,5,'#2b2c2938');
  if(dining){
    const wood=style==='cafe'?'#70503c':'#553d35';
    for(const [a,b] of [[-24,-37],[34,44]])polygon(c,wood,a,4,a+6,4,b+4,92,b,92);
    line(c,wood,4,-29,62,39,62);
    line(c,wood,6,-21,4,-33,-64);
    if(style==='cafe'){
      c.beginPath();c.moveTo(-30,-39);c.bezierCurveTo(-54,-91,-24,-101,-17,-67);
      c.quadraticCurveTo(-15,-49,-24,-26);c.strokeStyle=wood;c.lineWidth=6;c.stroke();
    }else{
      polygon(c,wood,-35,-81,-20,-84,-11,-26,-24,-21);
      polygon(c,'#a36652',-32,-76,-22,-78,-15,-31,-24,-28);
    }
  }else{
    line(c,'#586266',7,-6,10,-6,70);
    line(c,ink,5,-6,65,-38,83,-42,87);line(c,ink,5,-6,65,24,80,31,86);
    for(const wx of [-42,-6,31])oval(c,wx,88,6,4,ink);
    line(c,ink,7,-3,14,-23,10,-30,-46);
    polygon(c,'#324649',-40,-79,-23,-82,-14,-62,-17,-26,-29,-23,-36,-44);
    line(c,'#718580',2,-37,-74,-26,-76,-20,-63);
  }
  polygon(c,dining?'#664839':'#304346',-28,3,-17,-1,36,-1,43,4,38,11,-22,12);
  line(c,dining?honey:'#81938d',2,-23,4,33,4,39,5);
  c.restore();
}
function gpuTower(c,x,y) {
  polygon(c,'#29383e',x,y,x+47,y,x+47,y+77,x,y+77);
  polygon(c,'#536367',x+47,y,x+56,y-5,x+56,y+70,x+47,y+77);
  for(const cy of [y+22,y+51]){
    oval(c,x+22,cy,13,13,'#19292f');oval(c,x+22,cy,10,10,'#75847d');
    for(let i=0;i<5;i++) {
      const a=i*turn/5;
      oval(c,x+22+Math.cos(a)*5,cy+Math.sin(a)*5,4.5,2.6,'#37494c',a+.7);
    }
    oval(c,x+22,cy,2.6,2.6,'#bec4ac');
  }
  rect(c,x+5,y+68,22,2,'#74827a');rect(c,x+39,y+7,3,3,'#efb974');
}
function nearDesk(c,x,face,set,front){
  c.save();c.translate(x,0);c.scale(face,1);
  if(front){
    // Only the thin nosing crosses in front of the hands. The work surface,
    // keys and screen sit behind them, letting the fingers land on the keys.
    polygon(c,walnut,40,494,198,494,205,490,205,497,198,502,40,501);
    line(c,honey,1.5,41,494,198,494,205,490);
  }else{
    oval(c,132,611,97,5,'#30393835');
    for(const dx of [48,185])polygon(c,'#4c5753',dx,496,dx+7,496,dx+4,613,dx,613);
    if(set==='lab'){
      line(c,'#3a4545',2,149,491,152,525,138,547);
      gpuTower(c,122,533);
    }
    polygon(c,set==='lab'?'#b4ab92':'#b38d68',40,494,49,477,205,477,198,494);
    // Rear stand, bezel and a three-quarter screen face toward the chair.
    rect(c,140,457,5,22,'#495556');oval(c,141,479,14,2.5,'#455154');
    polygon(c,'#39494c',120,414,165,406,165,457,120,465);
    polygon(c,'#87a6a0',123,417,161,411,161,454,123,461);
    for(let k=0;k<5;k++)line(c,k%2?'#d5d8b4':'#536e70',1.6,127,426+k*5,145+k%3*4,423+k*5);
    polygon(c,'#354447',51,491,58,482,111,482,105,491);
    for(let row=0;row<3;row++)for(let col=0;col<10;col++)
      rect(c,58-row*1.3+col*4.9,483+row*2.4,3.5,1.4,'#c2c6b6');
    oval(c,119,487,5.5,3,'#55625d');
  }
  c.restore();
}
function seatedFurniture(c,set,time,front){
  const marks=seating[set];
  if(!marks || (set==='office' && (time<42 || time>=56)) ||
    (set==='lab' && (time<126 || time>=140)))return;
  if(!front)for(const [x,face] of marks)chair(c,x,face,set);
  if(set==='dinner'||set==='cafe'){
    if(!front)table(c,set==='dinner');
    else{
      // The near rim passes in front of the knees, below the gestures.
      const dinner=set==='dinner',x=dinner?627:643,w=dinner?166:161;
      c.beginPath();c.ellipse(x,485,w,14,0,0,Math.PI);
      c.strokeStyle=dinner?'#795746':'#946d51';c.lineWidth=2.5;c.stroke();
    }
  }else nearDesk(c,...marks[0],set,front);
}

function foreground(c,set,t) {
  c.translate(-Math.sin(t*.17)*9,0);
  if(set==='stage'){
    for(const x of [-17,53,1215,1283]){oval(c,x,694,32,35,'#293337');oval(c,x,738,60,30,'#293337');}
  } else if(set==='banquet'||set==='dinner'||set==='cafe'){
    const x=set==='cafe'?1216:46;
    oval(c,x,706,107,15,'#4d413a');rect(c,x-94,707,187,23,'#493e38');
    if(set==='banquet'){glass(c,x+12,695,1.6);glass(c,x-36,699,1.2);}
    else if(set==='dinner')plant(c,x,693,.94,true);
    else cup(c,x,694,1.45);
  } else if(set==='lab'){
    rect(c,-15,592,96,140,'#334549');rect(c,0,606,71,10,'#4b5e5c');
    for(let i=0;i<6;i++)rect(c,3,638+i*9,58,3,'#52625d');
  } else if(set==='university'){
    for(let i=0;i<5;i++){const x=-14+i*27;polygon(c,['#50483e','#745544','#485754'][i%3],
      x,716,x-7,644-i%2*12,x+16,641-i%2*12,x+23,716);}
  } else plant(c,set==='office'?56:1224,715,1.3,true);
}

let grain;
function patina(c){
  if(!grain){
    const tile=typeof OffscreenCanvas==='function'?new OffscreenCanvas(96,96):c.canvas?.ownerDocument?.createElement('canvas');
    if(!tile)return;
    tile.width=tile.height=96;
    const ctx=tile.getContext('2d'), image=ctx.createImageData(96,96);
    for(let i=0;i<96*96;i++){
      const value=hash(i+703)>.48?245:41;
      image.data.set([value,value*.96,value*.88,Math.floor(4+11*hash(i))],i*4);
    }
    ctx.putImageData(image,0,0);grain=tile;
  }
  const pattern=c.createPattern(grain,'repeat');if(pattern)rect(c,0,0,W,H,pattern);
}
export function drawSet(c,{set,time=0,layer='rear'}){
  if(!Object.hasOwn(scenes,set))return;
  c.save();
  try{
    c.beginPath();c.rect(0,0,W,H);c.clip();
    if(layer==='front'){seatedFurniture(c,set,time,true);foreground(c,set,time);return;}
    if(layer!=='rear')return;
    floor(c,set);
    c.save();
    c.translate(Math.sin(time*.17)*2,0);
    scenes[set](c,time);
    c.restore();
    seatedFurniture(c,set,time,false);
    const shade=c.createLinearGradient(0,0,W,0);
    shade.addColorStop(0,'#24303132');shade.addColorStop(.19,'#24303100');
    shade.addColorStop(.84,'#24303100');shade.addColorStop(1,'#2430312d');
    rect(c,0,0,W,H,shade);patina(c);
  }finally{c.restore();}
}
