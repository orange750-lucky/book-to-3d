import {drawFrame, duration} from '../../assets/movies/rivalry-reel.js';

// Chinese open captions are part of the picture, including in fullscreen.
const movie = new URL('../../assets/movies/rivalry-flashback.webm', import.meta.url);
let activeDialog;

export function playFlashback(done) {
  if (activeDialog) {
    activeDialog.focus();
    return;
  }

  const previousFocus = document.activeElement;
  const dialog = document.createElement('dialog');
  const video = document.createElement('video');
  const close = document.createElement('button');
  const status = document.createElement('span');
  const bar = document.createElement('div');
  dialog.setAttribute('aria-label', '第七章 · 历史回顾');
  dialog.style.cssText = 'padding:0;border:1px solid #a69776;background:#15231f;color:#f5ead1;width:min(1100px,96vw);max-width:96vw;box-shadow:0 0 0 100vmax #07120ff2';
  video.style.cssText = 'width:100%;max-height:78vh;display:block;background:#15231f';
  video.controls = true;
  video.playsInline = true;
  video.setAttribute('aria-label', '研究者之争，人物剧情动画，含中文字幕');
  close.type = 'button';
  close.textContent = '返回现场';
  close.style.cssText = 'font:inherit;color:inherit;background:transparent;border:1px solid #a69776;padding:.4em .9em;cursor:pointer';
  status.textContent = '第七章　回忆短片 · 剧情重现';
  status.setAttribute('role', 'status');
  bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:1em;padding:.65em 1em';
  const alternative = document.createElement('button');
  alternative.type = 'button';
  alternative.textContent = '播放兼容动画';
  bar.style.flexWrap = 'wrap';
  bar.append(status, alternative, close);
  dialog.append(video, bar);
  document.body.append(dialog);

  const request = new AbortController();
  let objectUrl;
  let animation = false;
  let frame;
  let watchdog;
  let audio;

  function releaseVideo() {
    clearTimeout(watchdog);
    request.abort();
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
  }

  const finish = () => {
    if (activeDialog !== dialog) return;
    activeDialog = undefined;
    cancelAnimationFrame(frame);
    releaseVideo();
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    dialog.close?.();
    dialog.remove();
    if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    done?.();
  };

  close.addEventListener('click', finish);
  video.addEventListener('ended', () => { if (!animation) finish(); });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    finish();
  });
  // Chapter shortcuts listen on the document while the scene is open.
  for (const type of ['keydown', 'keyup', 'keypress']) {
    dialog.addEventListener(type, event => event.stopPropagation());
  }
  function startAnimation() {
    if (animation || activeDialog !== dialog) return;
    animation = true;
    const offset = Math.min(video.currentTime || 0, duration);
    releaseVideo();

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    canvas.style.cssText = video.style.cssText + ';object-fit:contain';
    canvas.setAttribute('aria-label', '研究者之争，人物剧情动画，含中文字幕的动画');
    video.replaceWith(canvas);
    const context = canvas.getContext('2d');
    let cursor = offset;
    let started = performance.now();
    let paused = false;
    let music = true;
    const pause = document.createElement('button');
    pause.type = 'button';
    pause.textContent = '暂停';
    const seek = document.createElement('input');
    seek.type = 'range';
    seek.min = '0';
    seek.max = String(duration);
    seek.step = '0.1';
    seek.setAttribute('aria-label', '短片进度');
    seek.style.flex = '1 1 8em';
    bar.insertBefore(pause, alternative);
    bar.insertBefore(seek, alternative);
    const elapsed = () => cursor + (paused ? 0 : (performance.now() - started) / 1000);
    let previousFrame = -1;
    function tick() {
      const seconds = elapsed();
      if (seconds >= duration) return finish();
      const currentFrame = Math.floor(seconds * 24);
      if (currentFrame !== previousFrame) {
        drawFrame(context, seconds);
        seek.value = String(seconds);
        previousFrame = currentFrame;
      }
      if (!paused) frame = requestAnimationFrame(tick);
    }

    status.textContent = '第七章　回忆短片 · 剧情重现';
    audio = new Audio(new URL('../../assets/movies/rivalry-score.wav', import.meta.url));
    alternative.textContent = '开启配乐';
    function playScore() {
      if (audio.readyState) audio.currentTime = Math.min(duration, elapsed());
      audio.play().catch(() => {
        if (!paused && activeDialog === dialog) {music = false; alternative.textContent = '开启配乐';}
      });
    }
    function redraw() {
      cancelAnimationFrame(frame);
      previousFrame = -1;
      tick();
    }
    pause.onclick = () => {
      cursor = elapsed();
      started = performance.now();
      paused = !paused;
      pause.textContent = paused ? '播放' : '暂停';
      if (paused) audio.pause();
      else if (music) playScore();
      redraw();
    };
    seek.oninput = () => {
      cursor = Number(seek.value);
      started = performance.now();
      if (audio.readyState) audio.currentTime = cursor;
      redraw();
    };
    alternative.onclick = () => {
      music = !music;
      alternative.textContent = music ? '关闭配乐' : '开启配乐';
      if (music && !paused) playScore();
      else audio.pause();
    };
    audio.onloadedmetadata = () => { audio.currentTime = Math.min(duration, elapsed()); };
    audio.onplaying = () => { alternative.textContent = '关闭配乐'; };
    audio.onpause = () => { alternative.textContent = music ? '关闭配乐' : '开启配乐'; };
    tick();
    if (activeDialog === dialog) playScore();
  }

  alternative.onclick = startAnimation;
  video.addEventListener('error', startAnimation);
  function watchForStall() {
    clearTimeout(watchdog);
    if (animation || activeDialog !== dialog) return;
    const position = video.currentTime;
    watchdog = setTimeout(() => {
      if (video.currentTime > position) watchForStall();
      else startAnimation();
    }, 8000);
  }
  video.addEventListener('waiting', watchForStall);
  video.addEventListener('timeupdate', () => {
    if (video.currentTime > 0 && !video.paused) watchForStall();
  });
  video.addEventListener('pause', () => clearTimeout(watchdog));
  activeDialog = dialog;
  document.exitPointerLock?.();
  if (dialog.showModal) dialog.showModal();
  else {
    dialog.setAttribute('open', '');
    dialog.style.cssText += ';display:block;position:fixed;inset:0;margin:auto;height:fit-content;z-index:1000';
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') finish(); });
  }
  close.focus();
  watchForStall();
  async function start() {
    try {
      // The chapter server serves whole files. A Blob supports native seeking
      // even when the host has no HTTP Range or WebM MIME handling.
      if (movie.protocol === 'file:') {
        video.src = movie.href;
      } else {
        status.textContent = '正在载入历史回顾…';
        const response = await fetch(movie, {signal: request.signal});
        if (!response.ok) throw new Error('Movie unavailable');
        const bytes = await response.arrayBuffer();
        if (request.signal.aborted) return;
        objectUrl = URL.createObjectURL(new Blob([bytes], {type: 'video/webm'}));
        video.src = objectUrl;
      }
      status.textContent = '第七章　回忆短片 · 剧情重现';
      await video.play();
    } catch {
      startAnimation();
    }
  }
  start();
}
