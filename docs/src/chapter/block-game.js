import * as T from '../../vendor/three/three.module.js';
const shapes=[[[1,1,1,1]],[[2,2],[2,2]],[[0,3,0],[3,3,3]],[[0,4,4],[4,4,0]],[[5,5,0],[0,5,5]],[[6,0,0],[6,6,6]],[[0,0,7],[7,7,7]]];
const colors=['#14232c','#65cfdd','#f1cb65','#b79ae4','#83cc91','#e3898c','#75a4dc','#e6a665'];
export function blockGame(random=Math.random){
 const state={board:[],piece:null,x:3,y:0,score:0,lines:0,over:false,paused:false};let bag=[];
 function fits(piece,x,y){return piece.every((row,dy)=>row.every((v,dx)=>!v||(x+dx>=0&&x+dx<10&&y+dy<20&&(y+dy<0||!state.board[y+dy][x+dx]))))}
 function spawn(){if(!bag.length){bag=[0,1,2,3,4,5,6];for(let i=6;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}}state.piece=shapes[bag.pop()].map(r=>[...r]);state.x=Math.floor((10-state.piece[0].length)/2);state.y=0;if(!fits(state.piece,state.x,0))state.over=true;}
 function reset(){state.board=Array.from({length:20},()=>Array(10).fill(0));Object.assign(state,{score:0,lines:0,over:false,paused:false});bag=[];spawn()}
 function clear(){const remaining=state.board.filter(r=>r.some(v=>!v)),n=20-remaining.length;state.board=[...Array.from({length:n},()=>Array(10).fill(0)),...remaining];state.lines+=n;state.score+=[0,100,300,500,800][n]||0;return n}
 function step(){if(state.over||state.paused)return;if(fits(state.piece,state.x,state.y+1)){state.y++;return}state.piece.forEach((r,dy)=>r.forEach((v,dx)=>{if(v)state.board[state.y+dy][state.x+dx]=v}));clear();spawn()}
 function move(dx){if(!state.over&&!state.paused&&fits(state.piece,state.x+dx,state.y))state.x+=dx}
 function rotate(){if(state.over||state.paused)return;const rotated=state.piece[0].map((_,x)=>state.piece.map(r=>r[x]).reverse());for(const dx of [0,-1,1,-2,2])if(fits(rotated,state.x+dx,state.y)){state.piece=rotated;state.x+=dx;break}}
 function drop(){if(state.over||state.paused)return;while(fits(state.piece,state.x,state.y+1)){state.y++;state.score+=2}step()}
 reset();return {state,reset,move,rotate,step,drop,clear};
}
export function computerGame({onOpen,onClose}){
 const game=blockGame(),dialog=document.createElement('dialog');dialog.id='computer-game';dialog.style.cssText='padding:18px;border:2px solid #6ab0bb;border-radius:16px;background:#12222c;color:white;max-height:90vh;overflow:auto';
 dialog.innerHTML='<h2 style="margin:0 0 8px">电脑 · 方块小游戏</h2><p>← → 移动　↑ 旋转　↓ 加速　空格落下　Esc 返回房间</p><div class="game-view"></div><div><button data-game="left">左移</button><button data-game="rotate">旋转</button><button data-game="right">右移</button><button data-game="drop">落下</button><button data-game="pause">暂停</button><button data-game="reset">重新开始</button><button data-game="close">返回房间</button></div>';
 const canvas=document.createElement('canvas');canvas.width=400;canvas.height=520;canvas.style.cssText='max-height:60vh;max-width:100%;margin:auto';dialog.querySelector('.game-view').append(canvas);document.body.append(dialog);
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;let active=false,last=0,elapsed=0;
 function draw(){const s=game.state;ctx.fillStyle='#0c1b24';ctx.fillRect(0,0,400,520);ctx.fillStyle='white';ctx.font='18px sans-serif';ctx.fillText('BLOCKS',270,55);ctx.fillText('SCORE',270,100);ctx.fillText(String(s.score),270,130);ctx.fillText('LINES '+s.lines,270,175);ctx.font='14px sans-serif';ctx.fillText('↑ ROTATE',270,245);ctx.fillText('← → MOVE',270,275);ctx.fillText('SPACE DROP',270,305);
  function cell(x,y,v){ctx.fillStyle=colors[v];ctx.fillRect(12+x*24,18+y*24,23,23);if(v){ctx.strokeStyle='#ffffff55';ctx.strokeRect(14+x*24,20+y*24,19,19)}}s.board.forEach((row,y)=>row.forEach((v,x)=>cell(x,y,v)));s.piece.forEach((row,y)=>row.forEach((v,x)=>{if(v)cell(s.x+x,s.y+y,v)}));
  if(s.over||s.paused){ctx.fillStyle='#000b';ctx.fillRect(12,205,240,90);ctx.fillStyle='white';ctx.font='24px sans-serif';ctx.fillText(s.over?'GAME OVER':'PAUSED',35,258)}texture.needsUpdate=true;
 }
 function close(){if(!active)return;active=false;dialog.close();onClose();draw()}
 function open(){if(active)return;active=true;last=performance.now();elapsed=0;onOpen();dialog.showModal();draw()}
 function input(action){if(action==='close')return close();if(action==='reset')game.reset();else if(action==='pause')game.state.paused=!game.state.paused;else if(action==='left')game.move(-1);else if(action==='right')game.move(1);else if(action==='rotate')game.rotate();else if(action==='drop')game.drop();else if(action==='down')game.step();draw()}
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});dialog.querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>input(b.dataset.game));
 window.addEventListener('keydown',e=>{if(!active)return;if(e.key==='Tab')return;e.preventDefault();e.stopImmediatePropagation();const a={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'rotate',ArrowDown:'down',' ':'drop',Escape:'close',p:'pause',P:'pause'}[e.key];if(a)input(a)},true);
 function update(now){if(!active)return;const dt=Math.min(now-last,100);last=now;if(!game.state.paused&&!game.state.over){elapsed+=dt;if(elapsed>=Math.max(120,650-game.state.lines*20)){elapsed=0;game.step();draw()}}}
 draw();return {open,close,update,texture,active:()=>active,state:game.state};
}
