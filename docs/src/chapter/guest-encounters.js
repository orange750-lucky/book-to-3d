import * as T from '../../vendor/three/three.module.js';
import { articulatedPerson, beginMotion, poseArm, finishMotion, reachHand } from './character-rig.js';
import { attachAvatar } from './import-avatar.js';

const lyric = '怎么也飞不出，花花的世界，原来我是一只酒醉的蝴蝶';
const songUrl = new URL('../../assets/audio/room-207.m4a', import.meta.url);

function tap(ctx,bus,at,freq) {
  const osc=ctx.createOscillator(), env=ctx.createGain();
  osc.type='triangle'; osc.frequency.setValueAtTime(freq,at);
  osc.frequency.exponentialRampToValueAtTime(freq*.36,at+.12);
  env.gain.setValueAtTime(.28,at); env.gain.exponentialRampToValueAtTime(.0001,at+.15);
  osc.connect(env).connect(bus); osc.start(at); osc.stop(at+.16);
}

function box(parent,name,size,xyz,color) {
  const mesh=new T.Mesh(new T.BoxGeometry(...size),new T.MeshStandardMaterial({color,roughness:.73}));
  mesh.name=name; mesh.position.set(...xyz); parent.add(mesh); return mesh;
}
function oval(parent,name,size,xyz,color) {
  const mesh=new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshStandardMaterial({color}));
  mesh.scale.set(...size); mesh.name=name; mesh.position.set(...xyz); parent.add(mesh); return mesh;
}
function prop(parent,name) {
  const group=new T.Group(); group.name=name; parent.add(group); return group;
}
function makeActors(avatarSource) {
  const singer=articulatedPerson('guest-singer'), ceo=articulatedPerson('guest-ceo');
  const sync=[];
  const ownGeometry=new Set(), ownMaterial=new Set();
  function collect(node) {
    if (node.geometry) ownGeometry.add(node.geometry);
    if (node.material) for(const m of [].concat(node.material)) ownMaterial.add(m);
  }
  for(const actor of [singer,ceo]) {
    actor.traverse(collect);
    if(avatarSource) {
      sync.push(attachAvatar(actor,avatarSource));
      for(const j of Object.values(actor.userData.rig.joints)) for(const child of j.children)
        if(child.isMesh) collect(child);
      actor.traverse(n=>{
        if(n.material?.name==='Wolf3D_Outfit_Top') {
          n.material=n.material.clone(); ownMaterial.add(n.material);
          n.material.color.multiply(new T.Color(actor===singer ? 0xcf84a0 : 0x536071));
        }
      });
    } else actor.getObjectByName('torso').material.color.setHex(actor===singer ? 0x863d56 : 0x293342);
  }
  const hand=(a,s)=>a.getObjectByName(s+'-grip');
  const microphone=prop(hand(singer,'right'),'microphone');
  oval(microphone,'handle',[.026,.09,.026],[0,.04,0],0x39383c);
  oval(microphone,'grille',[.044,.050,.044],[0,-.064,0],0xaaa6a0);
  const cash=prop(hand(ceo,'left'),'cash');
  // Fan individual $100 notes so the count reads from the hall.
  const notes=[];
  const paper=globalThis.document?.createElement('canvas');
  const ink=paper?.getContext('2d');
  let print;
  if(ink){
    paper.width=256; paper.height=112;
    ink.fillStyle='#c8d2ac'; ink.fillRect(0,0,256,112);
    ink.strokeStyle='#4d6147'; ink.lineWidth=4; ink.strokeRect(6,6,244,100);
    ink.fillStyle='#3c533d'; ink.font='bold 36px serif'; ink.fillText('$100',13,46);
    ink.font='bold 24px serif'; ink.fillText('100',196,96);
    ink.beginPath(); ink.ellipse(133,56,28,39,0,0,2*Math.PI); ink.stroke();
    print=new T.CanvasTexture(paper); print.colorSpace=T.SRGBColorSpace;
  }
  for(let i=0;i<4;i++){
    const note=box(cash,'$100',[.20,.004,.094],[i*.055,i*.006,i*.013],0xd6ddbf);
    note.rotation.y=(i-1.5)*.14;
    if(print){
      const face=new T.Mesh(new T.PlaneGeometry(.20,.094),
        new T.MeshStandardMaterial({map:print,side:T.DoubleSide}));
      face.rotation.x=-Math.PI/2; face.position.y=.003; note.add(face);
    }
    notes.push(note);
  }
  const gun=prop(hand(ceo,'right'),'stage-prop');
  box(gun,'grip',[.042,.11,.055],[0,.008,0],0x584554);
  box(gun,'painted barrel',[.055,.064,.20],[0,.06,-.064],0x545366);
  box(gun,'orange cap',[.057,.066,.027],[0,.06,-.17],0xea8c3b);
  for(const p of [microphone,cash,gun]) p.traverse(collect);
  return {singer,ceo,cash,notes,gun,sync,dispose(){
    print?.dispose(); ownGeometry.forEach(g=>g.dispose()); ownMaterial.forEach(m=>m.dispose());
  }};
}

const rewards=[100,200,400];
const arrival=[[0,'knock'],[.65,'open']];
const visits=[
  ...rewards.map(()=>[...arrival,[1.35,'cash'],[3.45,'close'],[4.3,'end']]),
  [...arrival,[1.68,'punch'],[1.72,'swollen-cheek'],[3.05,'close'],[3.9,'end']],
  [...arrival,[1.25,'gun'],[2.45,'shot'],[2.65,'you-died'],[4.7,'close'],
   [4.85,'rebirth-message'],[7.15,'rebirth']]
];

// Anchors specify a complete local-to-world transform. With rooms alone,
// place each actor one metre inside its doorway, facing world -Z.
export function createGuestEncounters({rooms={}, singerAnchor, ceoAnchor, hero, avatarSource,
  onCue=()=>{}, onRebirth=()=>globalThis.location.reload(), audioContext,
  overlayParent=globalThis.document?.body, now=()=>performance.now()/1000}={}) {
  const a=makeActors(avatarSource);
  function place(actor,anchor,room) {
    if(anchor) anchor.add(actor);
    else {
      const parent=room?.door?.parent;
      if(!parent || !room.doorway) throw new Error('Provide an actor anchor or a parented room door and world-space doorway');
      parent.updateWorldMatrix(true,false);
      actor.position.copy(parent.worldToLocal(room.doorway.clone().add(new T.Vector3(0,0,1.05))));
      parent.getWorldQuaternion(actor.quaternion).invert();
      parent.add(actor);
    }
  }
  place(a.singer,singerAnchor,rooms.drunk); place(a.ceo,ceoAnchor,rooms.ceo);
  const home=a.ceo.position.clone(), homeRotation=a.ceo.quaternion.clone();
  const player=()=>typeof hero==='function'?hero():hero;
  const head=()=>player()?.userData.rig?.joints.head;
  const cheekPoint=new T.Vector3();
  function locateCheek(){
    const h=player();
    let skinned=false;
    h.traverse(n=>{if(n.isSkinnedMesh) skinned=true;});
    // Local to the unscaled driver head. The imported Wolf3D cheek surface
    // measures (0.0775, -0.0813, -0.1666) in this frame.
    return skinned ? cheekPoint.set(.074,-.081,-.163) : cheekPoint.set(.138,-.077,-.171);
  }
  const threshold=rooms.ceo?.doorway
    ? a.ceo.parent.worldToLocal(rooms.ceo.doorway.clone())
    : home.clone().add(new T.Vector3(0,0,-1.05).applyQuaternion(homeRotation));
  const impact=new T.Vector3();
  let cheek, knockCount=0, wallet=0, beats=[], visibleSince;
  let active=null, startTime=0, previous=now(), index=0, disposed=false, ctx=audioContext, bus;
  const overlay=overlayParent?.ownerDocument.createElement('div');
  if(overlay) {
    overlay.setAttribute('role','status');
    overlay.style.cssText='position:fixed;inset:0;z-index:1000;pointer-events:none;display:none;text-align:center;font-family:inherit';
    overlayParent.append(overlay);
  }
  const balance=overlayParent?.ownerDocument.createElement('output');
  if(balance){
    balance.style.cssText='display:none;position:fixed;right:2vw;top:12vh;z-index:990;color:#fff4de;background:#252925e8;padding:.4em .8em;pointer-events:none';
    overlayParent.append(balance);
  }
  function message(text,death=false) {
    if(!overlay) return;
    overlay.textContent=text; Object.assign(overlay.style,{
      display:text?'grid':'none',alignItems:death?'center':'end',paddingBottom:death?'0':'7vh',
      fontSize:death?'clamp(48px,10vw,140px)':'clamp(16px,2.5vw,36px)',
      color:death?'#cc554a':'#fff4de',background:death?'rgba(12,5,6,.92)':'transparent',
      textShadow:'0 2px 5px #171012'});
  }
  let recording, meter, mediaSource;
  const samples=new Uint8Array(256);
  function stopAudio() {
    if(recording){
      recording.onended=recording.onerror=null;
      recording.pause();
      recording.removeAttribute('src');
      recording.load();
      recording=null;
    }
    mediaSource?.disconnect(); mediaSource=null;
    meter?.disconnect(); meter=null;
    if(bus){bus.disconnect();bus=null;}
  }
  function playSong(){
    const clip=new globalThis.Audio(songUrl.href);
    recording=clip;
    if(bus){
      meter=ctx.createAnalyser();meter.fftSize=samples.length;
      mediaSource=ctx.createMediaElementSource(clip);
      mediaSource.connect(meter).connect(bus);
    }
    function end(failed){
      if(active!=='sing'||recording!==clip)return;
      rooms.drunk?.open?.(false);finish();
      onCue(failed?'song-error':'song-end',{actor:a.singer});
    }
    clip.onended=()=>end(false);
    clip.onerror=()=>end(true);
    clip.play().catch(()=>end(true));
  }
  function finish() {

    active=null; index=0; stopAudio(); message('');
    a.cash.visible=false; a.gun.visible=false;
    a.ceo.position.copy(home); a.ceo.quaternion.copy(homeRotation);
    for(const actor of [a.singer,a.ceo]){
      beginMotion(actor,1); finishMotion(actor,1);
      actor.getObjectByName('mouth').scale.y=1;
    }
    a.sync.forEach(f=>f());
  }
  function reset(){
    if(active) (active==='sing'?rooms.drunk:rooms.ceo)?.open?.(false);
    finish(); knockCount=0; wallet=0;
    if(balance) balance.style.display='none';
    if(cheek){
      cheek.removeFromParent(); cheek.geometry.dispose(); cheek.material.dispose(); cheek=null;
    }
  }
  function start(kind) {
    if(disposed || active || !['sing','knock'].includes(kind)) return false;
    if(kind==='knock'){
      if(knockCount===5 || (knockCount===3 && !head())) return false;
      beats=visits[knockCount++];
      if(knockCount===4) locateCheek();
    }
    active=kind; startTime=now(); index=0;
    const Audio=globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if(!ctx && Audio) ctx=new Audio();
    if(ctx && ctx.state!=='closed'){
      ctx.resume()?.catch(()=>{}); bus=ctx.createGain(); bus.connect(ctx.destination);
      if(kind==='knock') for(const [at,name] of beats) {
        if(name==='knock'||name==='punch'||name==='shot')
          tap(ctx,bus,ctx.currentTime+at,name==='shot'?520:name==='knock'?172:95);
      }
    }
    if(kind==='sing') {
      rooms.drunk?.open?.(true); message(lyric); onCue('sing',{actor:a.singer,text:lyric});playSong();
    }
    update(); return true;
  }
  function update() {
    if(disposed) return;
    const time=now(), t=Math.max(0,time-startTime), dt=Math.max(0,time-previous);
    previous=time;
    while(active==='knock' && index<beats.length && t>=beats[index][0]) {
      const [at,name]=beats[index];
      // Each title gets screen time even after a suspended or very slow frame.
      if((name==='rebirth-message'||name==='rebirth') && time-visibleSince<1.4) break;
      index++;
      const detail={actor:a.ceo,visit:knockCount,at};
      if(name==='open'||name==='close') rooms.ceo?.open?.(name==='open');
      if(name==='cash'){
        detail.amount=rewards[knockCount-1]; wallet+=detail.amount;
        a.notes.forEach((note,i)=>{note.visible=i<detail.amount/100;});
        detail.text='请别再敲门了';
        message('+$'+detail.amount+'　'+detail.text);
        if(balance){balance.textContent='钱包  $'+wallet; balance.style.display='block';}
      }
      if(name==='swollen-cheek'){
        message('这一拳打中了脸颊。半边脸肿了起来。');
        const face=head();
        if(face){
          cheek=oval(face,'swollen cheek',[.050,.042,.033],cheekPoint.toArray(),0xc78880);
          cheek.userData.collidable=false;
        }
      }
      if(name==='you-died'||name==='rebirth-message'){
        message(name==='you-died'?'YOU DIED':'我重生了，重生到还没走出房间的时候。',true);
        visibleSince=time;
      }
      if(name==='end'||name==='rebirth') finish();
      onCue(name,{...detail,wallet});
      if(name==='rebirth'){onRebirth();return;}
    }
    const singing=active==='sing', knock=active==='knock';
    const sway=Math.sin(time*1.65);
    for(const actor of [a.singer,a.ceo]) {
      beginMotion(actor,dt,0,time);
      const targets=actor.userData.rig.targets;
      targets.spine=[.012*Math.sin(time*2),.027*sway,.014*sway];
      targets.head=[.019*Math.cos(time*1.1),.045*Math.sin(time*.6),0];
    }
    if(singing) {
      let opening=0;
      if(meter){
        meter.getByteTimeDomainData(samples);
        let energy=0;
        for(const sample of samples)energy+=((sample-128)/128)**2;
        opening=Math.min(1,3.5*Math.sqrt(energy/samples.length));
      }
      a.singer.getObjectByName('mouth').scale.y=1+4*opening;
      const target=a.singer.userData.rig.targets;
      target.spine=[-.04,.07*sway,.065*Math.sin(t*4.7)];
      target.head=[-.09+.035*Math.sin(t*6),-.11,.04*sway];
      poseArm(a.singer,'right',.53,2.22,-.58);
      poseArm(a.singer,'left',.29+.19*sway,.43,.18);
    }
    if(knock&&knockCount<=3)a.ceo.getObjectByName('mouth').scale.y=t>=1.35&&t<3.35?1+3*Math.abs(Math.sin(t*11)):1;
    a.cash.visible=knock&&knockCount<=3&&t>=1.35&&t<3.45;
    a.gun.visible=knock&&knockCount===5&&t>=1.25&&t<4.7;
    a.ceo.position.copy(home); a.ceo.quaternion.copy(homeRotation);
    if(knock){
      const retreat=knockCount<=3?2.70:knockCount===4?2.30:3.85;
      const out=T.MathUtils.smoothstep(t,.15,1.32);
      const back=T.MathUtils.smoothstep(t,retreat,retreat+.75);
      a.ceo.position.lerp(threshold,out-back);
      // Two planted steps on each leg of the short walk.
      const stride=Math.sin(2*Math.PI*(out+back));
      for(const [side,sign] of [['left',1],['right',-1]]){
        const targets=a.ceo.userData.rig.targets;
        targets[side+'-leg']=[sign*stride*.42,0,0];
        targets[side+'-knee']=[-Math.max(0,sign*stride)*.55,0,0];
        targets[side+'-arm']=[-sign*stride*.23,0,sign*.06];
      }
    }
    let reach=0;
    if(a.cash.visible) poseArm(a.ceo,'left',.95,.43,.12);
    if(knock&&knockCount===4&&t>1.1&&t<2.55&&head()){
      const parent=a.ceo.parent;
      head().localToWorld(impact.copy(cheekPoint));
      const dest=parent.worldToLocal(impact.clone());
      const dx=dest.x-a.ceo.position.x, dz=dest.z-a.ceo.position.z;
      const dist=Math.hypot(dx,dz);
      reach=T.MathUtils.smoothstep(t,1.29,1.68)*(1-T.MathUtils.smoothstep(t,1.83,2.55));
      if(dist>.01){
        a.ceo.rotation.y=Math.atan2(-dx,-dz);
        const travel=Math.max(0,dist-.50)*reach;
        a.ceo.position.x+=dx/dist*travel; a.ceo.position.z+=dz/dist*travel;
      }
      poseArm(a.ceo,'right',.22+1.45*reach,1.8-1.6*reach,-.17);
    }
    if(a.gun.visible){
      poseArm(a.ceo,'right',1.17,.35,-.04);
      a.gun.rotation.x=-1.52;
    }
    finishMotion(a.singer,dt); finishMotion(a.ceo,dt);
    if(reach>.1){
      const hand=a.ceo.getObjectByName('right-grip').getWorldPosition(new T.Vector3());
      reachHand(a.ceo,hand.lerp(impact,reach),'right');
    }
    a.sync.forEach(f=>f());
  }
  reset();
  return {start,update,reset,actors:{singer:a.singer,ceo:a.ceo},get active(){return active;},
    get wallet(){return wallet;},get knockCount(){return knockCount;},
    dispose(){if(disposed)return;disposed=true;reset();a.singer.removeFromParent();a.ceo.removeFromParent();
      overlay?.remove();balance?.remove();a.dispose();if(ctx&&!audioContext&&ctx.state!=='closed')ctx.close().catch(()=>{});}};
}
