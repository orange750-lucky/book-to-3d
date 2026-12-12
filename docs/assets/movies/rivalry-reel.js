// Coordinates describe marks on the set; the camera moves independently of the cast.
import {actor} from './film-cast.js';
import {drawSet} from './film-sets.js';

const W = 1280, H = 720, sceneLength = 14;
export const duration = 168;
const clamp = x => Math.max(0, Math.min(1,x));
const ease = x => {x=clamp(x);return x*x*(3-2*x)};
const mix = (a,b,f) => a+(b-a)*f;
function role(id, x, face, beats, options={}) {return {id,x,face,beats,...options}}
function shot(from, x, y, zoom, pan=0, push=.04) {return {from,x,y,zoom,pan,push}}

// Dialogue is dramatized from the chapter. Each scene has its own stage marks,
// actor cues and edit points. No screen pages or still illustrations are sequenced.
const scenes = [
  {
    set:'banquet', place:'太浩湖 · 2013 年 12 月', sub:['宴会上，勒昆举杯。几个月前，这间实验室还没有名字。','在他接到邀请以前，还有另一场谈判。'],
    cast:[role('farabet',340,1,[[0,'walk'],[2.6,'listen'],[8,'nod']],{entrance:[154,2.6]}), role('lecun',713,-1,[[0,'talk'],[3.6,'toast'],[7.6,'talk'],[9,'toast']]),role('guest',1050,-1,[[0,'listen'],[5,'toast']],{scale:.86})],
    cuts:[shot(0,600,361,1,-16),shot(3.5,701,378,1.55,-12,.11),shot(8,416,389,1.48,45)]
  },{
    set:'office',place:'门洛帕克 · DeepMind 收购谈判',sub:['哈萨比斯提出条件，希望独立的伦理委员会监督技术的使用。','扎克伯格没有同意。这场谈判就此止步。'],
    cast:[role('hassabis',474,1,[[0,'talk'],[3.3,'offer'],[7.7,'listen'],[10.5,'refuse']]),role('mark',773,-1,[[0,'listen'],[5,'bend'],[7,'refuse'],[10,'talk']])],
    cuts:[shot(0,626,385,1.15),shot(3,493,382,1.65,24),shot(7,756,361,1.67,-14,.08),shot(11,620,374,1.2)]
  },{
    set:'cafe',place:'湾区 · 夏天的午餐',sub:['布尔德夫约兰扎托吃午饭，先邀他作报告，接着问起他换工作的打算。','兰扎托想把时间还给研究。他得先知道，这家公司肯给他多少自由。'],
    cast:[role('bourdev',460,1,[[0,'talk'],[2.6,'toast'],[5,'offer'],[9,'listen']],{seated:true}),role('ranzato',826,-1,[[0,'listen'],[4.8,'nod'],[7.2,'talk'],[11,'point']],{seated:true})],
    cuts:[shot(0,624,430,1.02,18),shot(4.7,518,449,1.51),shot(8,797,448,1.66,-12)]
  },{
    set:'office',place:'Facebook 总部 · 相邻的工位',sub:['扎克伯格许诺建立长期研究实验室。兰扎托搬进总部，坐在他身边。','施罗普弗还在找一位主任，一位能让同行也愿意加入的人。'],
    cast:[role('ranzato',420,1,[[0,'type'],[6,'talk'],[10,'type']],{seated:true}),role('mark',725,-1,[[0,'point'],[5,'listen'],[9,'talk']]),role('schroepfer',967,-1,[[0,'walk'],[2.8,'listen'],[9,'nod']],{entrance:[1150,2.8],scale:.92})],
    cuts:[shot(0,655,402,1.01,-11),shot(3,480,437,1.52,48),shot(9.1,870,369,1.4,20)]
  },{
    set:'office',place:'湾区 · NIPS 会议前夕',sub:['听说兰扎托要去太浩湖，扎克伯格跟上来问起了 NIPS。','兰扎托建议他正式上台演讲。启程前，扎克伯格先约了勒昆吃饭。'],
    cast:[role('mark',526,1,[[0,'walk'],[3.8,'talk'],[8.4,'listen']],{entrance:[204,3.8]}),role('ranzato',827,-1,[[0,'carry'],[4,'nod'],[7,'point'],[10,'talk']])],
    cuts:[shot(0,487,385,1.13,135),shot(4,560,375,1.66),shot(8.2,804,376,1.62,-12)]
  },{
    set:'dinner',place:'帕洛阿尔托 · 家中晚餐',sub:['晚餐时，扎克伯格谈起一个念头：让机器听懂人说的话，替人办事。','勒昆把话题拉回到实验室。如果做出了成果，研究者能公开发表吗？'],
    cast:[role('mark',440,1,[[0,'toast'],[3.1,'talk'],[6,'point'],[8,'listen'],[11,'nod']],{seated:true}),role('lecun',815,-1,[[0,'listen'],[3,'nod'],[7.2,'talk'],[10.7,'point']],{seated:true})],
    cuts:[shot(0,622,439,1.07),shot(3.3,480,437,1.73,20),shot(7.1,789,441,1.75,-16),shot(11.4,625,450,1.27)]
  },{
    set:'aquarium',place:'次日 · 玻璃会议室',sub:['隔天，扎克伯格把邀请说得很直接。他希望勒昆亲手建立这间实验室。','勒昆要留在纽约，也要继续在纽约大学教书。两个条件都得到了应允。'],
    cast:[role('mark',520,1,[[0,'talk'],[3.5,'offer'],[6,'listen'],[9,'nod'],[10.25,'walk'],[11,'shake']],{travel:[10.25,11,520,548]}),role('lecun',744,-1,[[0,'listen'],[5.8,'point'],[8,'talk'],[10.25,'walk'],[11,'shake']],{travel:[10.25,11,744,720]})],
    cuts:[shot(0,624,367,1.03),shot(3.3,531,379,1.55,21),shot(6.3,736,365,1.71),shot(10.8,630,408,1.58,0,.12)]
  },{
    set:'stage',place:'太浩湖 · 宴会与大会',sub:['回到宴会。勒昆宣布，新实验室 FAIR 将在曼哈顿落脚。弗格斯也加入团队。','随后扎克伯格走上 NIPS 主厅的讲台，当众宣布这个消息。'],
    cast:[role('lecun',562,1,[[0,'talk'],[3,'point'],[6,'listen'],[8,'applaud']]),role('fergus',327,1,[[0,'listen'],[4,'nod'],[7.8,'applaud']],{scale:.95}),role('mark',792,-1,[[0,'listen'],[5.8,'walk'],[8.3,'talk'],[11,'point']],{travel:[5.8,8.3,977,792]})],
    cuts:[shot(0,548,366,1.51),shot(4,610,372,1),shot(7.8,805,369,1.58,0,.1)]
  },{
    set:'university',place:'纽约 · 横跨大学与实验室',sub:['辛顿在多伦多开了先例。勒昆也把一周分开，一天在大学，四天在公司。','讲台上的想法成为论文和代码。公司里的研究，也重新流回大学。'],
    cast:[role('lecun',500,1,[[0,'write'],[5,'point'],[9,'talk']]),role('fergus',810,-1,[[0,'listen'],[5,'write'],[8,'nod'],[10,'offer']])],
    cuts:[shot(0,625,383,1.08,-18),shot(3.9,516,392,1.56,7),shot(9,748,387,1.43,-45)]
  },{
    set:'lab',place:'微软研究院 · 桌下的 GPU',sub:['在微软，齐特尼克、吉尔希克和米切尔研究怎样让机器给照片配上文字。','几台 GPU 塞在桌下。别人传来的研究工具，他们还得先让它在 Windows 上跑起来。'],
    cast:[role('mitchell',451,1,[[0,'type'],[4.5,'point'],[8.5,'type']],{seated:true}),role('girshick',720,-1,[[0,'listen'],[4.5,'bend'],[8,'talk'],[11,'bend']]),role('zitnick',937,-1,[[0,'carry'],[5,'listen'],[10,'point']],{scale:.92})],
    cuts:[shot(0,639,409,1,16),shot(3.5,475,437,1.62),shot(7.1,698,465,1.55,-12)]
  },{
    set:'lab',place:'此后 · 人才流动',sub:['吉尔希克和齐特尼克去了 Facebook，米切尔去了谷歌。','一个研究者的去向，常常牵动整个团队。争夺人才的代价也越来越高。'],
    cast:[role('girshick',463,1,[[0,'carry'],[2,'walk'],[6,'nod']],{travel:[2,6,186,463]}),role('mitchell',817,-1,[[0,'write'],[4,'listen'],[7,'talk'],[10,'carry']]),role('zitnick',628,-1,[[0,'listen'],[4.5,'nod'],[8,'offer']],{scale:.94})],
    cuts:[shot(0,429,384,1.19,92),shot(5.5,633,383,1.34),shot(8.6,805,371,1.63)]
  },{
    set:'baidu',place:'硅谷与北京 · 2014 年',sub:['Facebook 组建 FAIR，谷歌收购 DeepMind，竞争越过了太平洋。','吴恩达将主持百度设在硅谷和北京的实验室。回忆至此，宴会的掌声又响起来。'],
    cast:[role('ng',576,1,[[0,'walk'],[3,'talk'],[7,'point'],[10,'listen']],{entrance:[337,3]}),role('guest',845,-1,[[0,'type'],[4,'listen'],[8,'nod'],[10,'applaud']],{seated:true})],
    cuts:[shot(0,586,378,1.05,28),shot(4,583,377,1.52),shot(9,672,384,1.12,0,-.08)]
  }
];
export const captions = scenes.flatMap((s,i)=>s.sub.map((text,j)=>({start:i*14+j*7,end:i*14+j*7+7,text})));

function performer(c,r,t) {
  let x=r.x;
  if(r.entrance)x=mix(r.entrance[0],r.x,clamp(t/r.entrance[1]));
  if(r.travel){const [start,end,a,b]=r.travel;x=mix(a,b,clamp((t-start)/(end-start)))}
  const k=r.beats.findLastIndex(([start])=>start<=t);
  const [start,action]=r.beats[k],end=r.beats[k+1]?.[0]??sceneLength;
  const scale=r.scale??1, y=615-(1-scale)*130;
  c.save();c.translate(x,y);c.scale(scale,scale*.22);
  const shadow=c.createRadialGradient(0,0,1,0,0,83);shadow.addColorStop(0,'#201b1b65');shadow.addColorStop(1,'#201b1b00');
  c.fillStyle=shadow;c.fillRect(-83,-83,166,166);c.restore();
  actor(c,{id:r.id,x,y,scale,face:r.face,action,time:t-start,progress:clamp((t-start)/(end-start)),seated:!!r.seated,phase:r.x*.017});
}

function caption(c,text) {
  c.font="500 27px 'Noto Serif SC',serif";c.textAlign='center';c.textBaseline='middle';
  const rows=[''];
  for(const ch of text){const k=rows.length-1;if(c.measureText(rows[k]+ch).width>1150)rows.push(ch);else rows[k]+=ch}
  c.lineJoin='round';c.lineWidth=4;c.strokeStyle='#141617ca';c.fillStyle='#fff8e7';
  rows.forEach((line,j)=>{const y=H-37-(rows.length-1-j)*33;c.strokeText(line,W/2,y);c.fillText(line,W/2,y)});
}

export function drawFrame(c,seconds) {
  const index=Math.min(scenes.length-1,Math.floor(Math.max(0,seconds)/sceneLength)),s=scenes[index];
  const sceneTime=Math.min(sceneLength,Math.max(0,seconds-index*sceneLength));
  // Match back to the raised glass at the banquet just before control returns to LeCun.
  const returning=index===scenes.length-1 && sceneTime>=11.8;
  const staged=returning?scenes[0]:s;
  const t=returning?4.6+sceneTime-11.8:sceneTime;
  const k=staged.cuts.findLastIndex(v=>v.from<=t),view=staged.cuts[k];
  const p=ease((t-view.from)/((staged.cuts[k+1]?.from??sceneLength)-view.from));
  const closeUp=view.zoom>=1.48;
  // In a reverse close-up leave space along the eyeline and keep the eyes
  // near the upper third. Wider setups retain the entire performance.
  const zoom=(closeUp?view.zoom*1.72:view.zoom)+view.push*p;
  const halfWidth=W/(2*zoom);
  const centreX=Math.max(halfWidth,Math.min(W-halfWidth,view.x+view.pan*p));
  const centreY=Math.max(316/zoom,Math.min(H-314/zoom,view.y-(closeUp?5:0)));
  c.save();c.fillStyle='#191c22';c.fillRect(0,0,W,H);
  c.save();c.beginPath();c.rect(0,29,W,630);c.clip();
  c.translate(W/2,345);c.scale(zoom,zoom);c.translate(-centreX,-centreY);
  drawSet(c,{set:staged.set,time:seconds,layer:'rear'});
  for(const r of staged.cast.slice().sort((a,b)=>(a.scale??1)-(b.scale??1)))performer(c,r,t);
  drawSet(c,{set:staged.set,time:seconds,layer:'front'});
  c.restore();
  const edge=c.createRadialGradient(633,327,240,633,327,755);edge.addColorStop(0,'#20150c00');edge.addColorStop(1,'#100f182e');
  c.fillStyle=edge;c.fillRect(0,29,W,630);
  if(t<3.3){
    c.save();c.globalAlpha=clamp((3.3-t)*2)*clamp(t*4);
    c.font="500 22px 'Noto Serif SC',serif";c.textAlign='left';c.lineWidth=4;c.strokeStyle='#1b1d20c9';c.fillStyle='#fff3d9';
    c.strokeText(s.place,48,80);c.fillText(s.place,48,80);c.restore();
  }
  caption(c,s.sub[sceneTime<7?0:1]);
  const fade=index===0?1-clamp(seconds*2):0,endFade=clamp((seconds-duration+1.2)/1.2);
  if(fade||endFade){c.globalAlpha=Math.max(fade,endFade);c.fillStyle='#151619';c.fillRect(0,0,W,H)}
  c.restore();
}
