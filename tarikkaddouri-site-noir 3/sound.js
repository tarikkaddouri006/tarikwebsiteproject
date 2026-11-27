// Sound: "Where Are We Going" plays from the first moment the browser allows,
// plus small, quiet sounds for each thing you touch.
(() => {
  const btn = document.getElementById('snd');
  const TRACK = 'media/where-are-we-going.mp3';
  const VOL = 0.55;              // soundtrack level
  const FX = 1.0;                // level of the click sounds, relative

  let muted = false;
  try { muted = localStorage.getItem('tk-sound') === 'off'; } catch (e) {}

  const music = new Audio(TRACK); window.tkMusic = music;
  music.loop = true; music.preload = 'auto'; music.volume = 0;
  let playing = false, ac = null, mGain = null, fxOut = null;

  function label() {
    if (!btn) return;
    btn.textContent = muted ? 'Sound off' : 'Sound on';
    btn.setAttribute('aria-pressed', String(!muted));
  }
  label();

  // fade the soundtrack, through Web Audio once it exists (iPhone ignores audio.volume)
  function fade(to, sec) {
    if (mGain) {
      const t = ac.currentTime; mGain.gain.cancelScheduledValues(t);
      mGain.gain.setValueAtTime(mGain.gain.value, t); mGain.gain.linearRampToValueAtTime(to, t + sec);
      music.volume = 1;
    } else {
      const from = music.volume, t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0) / (sec * 1000)); music.volume = from + (to - from) * k; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  }
  function start() {
    if (muted) return;
    const p = music.play();
    if (p && p.then) p.then(() => { playing = true; fade(VOL, 2.5); }).catch(() => {});
    else { playing = true; fade(VOL, 2.5); }
  }

  // 1. try straight away (works where the browser allows sound on arrival)
  start();

  // 2. otherwise the very first touch, click or key starts it
  let firstGesture = false;
  function wake() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; comp.connect(ac.destination);
        fxOut = ac.createGain(); fxOut.gain.value = FX; fxOut.connect(comp);
      } catch (e) { ac = null; }
      // route the soundtrack through the same engine so it can fade on iPhone; if that fails, it just plays as is
      if (ac && new URL(music.currentSrc || music.src, location.href).origin === location.origin) try {
        const src = ac.createMediaElementSource(music);
        mGain = ac.createGain(); mGain.gain.value = playing ? VOL : 0;
        src.connect(mGain); mGain.connect(ac.destination);
        music.volume = 1;
      } catch (e) { mGain = null; if (playing) music.volume = VOL; }
    }
    if (ac && ac.state !== 'running') ac.resume();
    if (!playing && !muted) { firstGesture = true; start(); setTimeout(() => { firstGesture = false; }, 700); }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, wake, { capture: true, passive: true }));

  // the button: on / off, remembered for next visit
  if (btn) btn.addEventListener('click', () => {
    if (firstGesture) return; // this click just started the music: don't turn it straight off
    muted = !muted; label();
    try { localStorage.setItem('tk-sound', muted ? 'off' : 'on'); } catch (e) {}
    if (muted) { fade(0, 0.8); setTimeout(() => { if (muted) music.pause(); }, 850); }
    else { start(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) music.pause(); else if (playing && !muted) music.play().catch(() => {});
  });

  // ---------- the small sounds ----------
  let noise;
  function nb() { if (noise) return noise; const b = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (noise = b); }
  const ok = () => ac && !muted && ac.state !== 'closed';

  // soft mallet note: the objects on the desk
  function mallet(freq, amp = 0.09, dur = 0.55) {
    const t = ac.currentTime;
    [1, 2.01, 3.98].forEach((m, i) => {
      const o = ac.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = freq * m;
      const g = ac.createGain(); const a = amp / (1 + i * 2.4);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (1 + i));
      o.connect(g); g.connect(fxOut); o.start(t); o.stop(t + dur + 0.05);
    });
  }
  // filtered air: windows opening and closing
  function air(up, amp = 0.05) {
    const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = nb();
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(up ? 500 : 2600, t); f.frequency.exponentialRampToValueAtTime(up ? 2600 : 450, t + 0.32);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    s.connect(f); f.connect(g); g.connect(fxOut); s.start(t); s.stop(t + 0.42);
    if (up) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.2);
      const g2 = ac.createGain(); g2.gain.setValueAtTime(0.08, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g2); g2.connect(fxOut); o.start(t); o.stop(t + 0.25); }
  }
  // tick: buttons, thumbnails, copy
  function tick(freq = 2400, amp = 0.035) {
    const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = nb();
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 6;
    const g = ac.createGain(); g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    s.connect(f); f.connect(g); g.connect(fxOut); s.start(t, Math.random() * 0.4); s.stop(t + 0.06);
  }
  // film advance: a projector gate, two quick mechanical clicks
  function gate() { tick(1800, 0.05); setTimeout(() => ok() && tick(3200, 0.03), 38); }

  // one note per object, from the same scale as the soundtrack's mood (D minor pentatonic)
  const NOTES = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46];

  // clicking an object on the desk
  addEventListener('click', e => {
    if (!ok()) return;
    const obj = e.target.closest && e.target.closest('.obj');
    if (obj) { if (!obj._go) mallet(NOTES[+obj.dataset.o || 0]); return; }
    if (e.target.closest('#snd')) return;
    if (e.target.closest('.w-thumbs button, .copy, a, button')) tick();
  }, true);
  // hovering an object or a thumbnail: barely there
  let lastHover = null;
  document.addEventListener('pointerover', e => {
    if (!ok() || e.pointerType !== 'mouse') return;
    const el = e.target.closest && e.target.closest('.obj, .w-thumbs button');
    if (!el || el === lastHover) return; lastHover = el;
    if (el.classList.contains('obj')) mallet(NOTES[+el.dataset.o || 0] * 2, 0.018, 0.3); else tick(3600, 0.015);
  });
  document.addEventListener('pointerout', e => { if (e.target.closest && e.target.closest('.obj, .w-thumbs button') === lastHover) lastHover = null; });

  // any window opening or closing
  document.querySelectorAll('.win').forEach(w => {
    let was = w.classList.contains('open'), wasClosing = false;
    new MutationObserver(() => {
      const open = w.classList.contains('open'), closing = w.classList.contains('closing');
      if (ok()) { if (open && !was && !closing) air(true); if (closing && !wasClosing) air(false, 0.035); }
      was = open; wasClosing = closing;
    }).observe(w, { attributes: true, attributeFilter: ['class'] });
  });

  // the roll calls this on every new film
  window.tkTone = () => { if (ok()) gate(); };
})();
