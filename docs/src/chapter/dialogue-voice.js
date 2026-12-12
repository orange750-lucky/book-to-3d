export function dialogueVoice(container){
 const synth=window.speechSynthesis,button=document.createElement('button');let enabled=true,current=null,serial=0,active=false;
 button.textContent='配音：开';container.append(button);
 const hint=document.createElement('small');container.append(hint);
 function stop(){serial++;active=false;synth?.cancel()}
 function say(name,text){stop();current={name,text};if(!enabled)return;if(!synth||!window.SpeechSynthesisUtterance){hint.textContent='当前浏览器不支持语音朗读，请使用文字对白。';return}
  const clean=text.includes('\n\n')?text.split('\n\n').slice(1).join('\n\n'):text;
  const utterance=new SpeechSynthesisUtterance(clean);utterance.lang='en-US';utterance.rate=name.startsWith('LeCun')?.92:1;utterance.pitch=name.startsWith('Mark')?1.04:.95;
  const voices=synth.getVoices().filter(v=>/^en/i.test(v.lang));if(voices.length)utterance.voice=voices[(name.startsWith('LeCun')?1:0)%voices.length];
  const token=serial;utterance.onstart=()=>{if(token===serial){active=true;hint.textContent='正在朗读 · 系统合成音（非真人原声）'}};utterance.onend=()=>{if(token===serial){active=false;hint.textContent='朗读结束'}};
  utterance.onerror=e=>{if(token===serial){active=false;if(!['canceled','interrupted'].includes(e.error))hint.textContent='语音未能播放。请检查浏览器声音权限及系统英文语音。'}};
  synth.speak(utterance);
 }
 button.onclick=()=>{enabled=!enabled;button.textContent='配音：'+(enabled?'开':'关');if(!enabled){stop();hint.textContent='配音已关闭'}else if(current)say(current.name,current.text)};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});window.addEventListener('pagehide',stop);
 return {say,stop,active:()=>active,enabled:()=>enabled};
}
