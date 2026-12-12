import * as T from '../../vendor/three/three.module.js';
export {articulatedPerson as person} from './character-rig.js';
export function effects(model){
 const parts=[];model.traverse(o=>{if(o.name.startsWith('Phone '))parts.push({o,x:o.position.x,z:o.position.z})});
 let audio=null,ringGain=null,voices=[],lastPulse=-10;
 function stop(){for(const o of voices){try{o.stop()}catch{}}voices=[];if(ringGain){ringGain.disconnect();ringGain=null}}
 function unlock(){audio??=new AudioContext();audio.resume().catch(()=>{});}
 window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
 return {status:()=>({audio:audio?.state||'locked',voices:voices.length,phoneOffset:parts[0]?parts[0].o.position.x-parts[0].x:0}),
 update(t,answered,level,speaker,people){
  const ringing=!answered&&level===0&&!document.hidden;
  const vibrating=ringing&&(t%3)<1.2;
  for(const {o,x,z} of parts){o.position.x=x+(vibrating?Math.sin(t*95)*.016:0);o.position.z=z+(vibrating?Math.cos(t*83)*.008:0)}
  if(!ringing)stop();
  else if(audio?.state==='running'&&t-lastPulse>3){stop();lastPulse=t;ringGain=audio.createGain();ringGain.connect(audio.destination);const now=audio.currentTime;ringGain.gain.setValueAtTime(0,now);for(const delay of [0,.35,.7]){ringGain.gain.setValueAtTime(0,now+delay);ringGain.gain.linearRampToValueAtTime(.025,now+delay+.02);ringGain.gain.setValueAtTime(.025,now+delay+.20);ringGain.gain.linearRampToValueAtTime(0,now+delay+.25)}for(const frequency of [660,880]){const o=audio.createOscillator();o.frequency.value=frequency;o.connect(ringGain);o.start(now);o.stop(now+1.1);voices.push(o)}}
  for(const p of people){const mouth=p.getObjectByName('mouth');if(mouth)mouth.scale.y=p===speaker?1+5*Math.max(0,Math.sin(t*13)):1}
 }};
}
