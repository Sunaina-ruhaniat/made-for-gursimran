/* Made for Gursimran — scene engine. All words live in config.js. */
(() => {
  "use strict";

  const C = window.SITE_CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (e) { return null; }
  }

  // Blur-in words. *phrase* stays together and gets the champagne highlight.
  function words(s, delay = 0) {
    const out = [];
    const re = /\*(.+?)\*(\S*)|(\S+)/g;
    let m, i = 0;
    const parts = [];
    while ((m = re.exec(s))) {
      const inner = m[3] != null ? esc(m[3]) : `<em>${esc(m[1])}</em>${esc(m[2])}`;
      // A lone emoji sticks to the word before it, so it never wraps onto its own line.
      if (m[3] != null && parts.length && /^[\p{Extended_Pictographic}\uFE0F\u200D]+$/u.test(m[3])) parts[parts.length - 1] += "&nbsp;" + inner;
      else parts.push(inner);
    }
    for (const inner of parts) out.push(`<span class="w" style="--i:${i++};--d:${delay}ms">${inner}</span>`);
    return out.join(" ");
  }
  const chars = (s) => [...s].map((c, i) => `<span class="w" style="--i:${i};--step:42ms">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("");

  let toastTimer;
  function toast(text, ms = 2800) {
    const t = $("#toast");
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), ms);
  }

  /* ───────── Sound: generative piano + pad, soft effects. Never autoplays. ───────── */
  const Sound = (() => {
    const btn = $("#soundBtn");
    let ctx = null, out, musicBus, sfxBus, noiseBuf, on = false, audio = null, timer = null, nextT = 0, step = 0;
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const CHORDS = [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 69]]; // Dmaj7 · Bm7 · Gmaj7 · A
    const BASS = [38, 35, 43, 45];
    const ARP = [0, 1, 2, 3, 2, 1, 3, 2];
    const BEAT = 60 / 68;

    function init() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
      const verb = ctx.createConvolver();
      const len = ctx.sampleRate * 3;
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
      verb.buffer = ir;
      const verbGain = ctx.createGain(); verbGain.gain.value = 0.42;
      verb.connect(verbGain); verbGain.connect(out);
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3000;
      musicBus = ctx.createGain(); musicBus.gain.value = 0;
      musicBus.connect(lp); lp.connect(out); lp.connect(verb);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.45;
      sfxBus.connect(out); sfxBus.connect(verb);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      return true;
    }
    function voice(freq, at, { type = "sine", attack = 0.006, peak = 0.2, decay = 2, bus = musicBus, to = null } = {}) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, at);
      if (to) o.frequency.exponentialRampToValueAtTime(to, at + decay);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
      o.connect(g); g.connect(bus);
      o.start(at); o.stop(at + attack + decay + 0.05);
    }
    function piano(m, at, vel) {
      const f = mtof(m);
      voice(f, at, { type: "triangle", peak: 0.11 * vel, decay: 2.4 });
      voice(f * 2, at, { peak: 0.025 * vel, decay: 1.2 });
    }
    function pad(chord, at, dur) {
      chord.forEach((m) => [-4, 4].forEach((cents) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = mtof(m - 12); o.detune.value = cents;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(0.022, at + 1.4);
        g.gain.setValueAtTime(0.022, at + dur);
        g.gain.linearRampToValueAtTime(0.0001, at + dur + 1.6);
        o.connect(g); g.connect(musicBus); o.start(at); o.stop(at + dur + 1.7);
      }));
    }
    function schedule() {
      while (nextT < ctx.currentTime + 0.6) {
        const ci = Math.floor(step / 8) % 4, pos = step % 8, chord = CHORDS[ci];
        if (pos === 0) { pad(chord, nextT, BEAT * 4); voice(mtof(BASS[ci]), nextT, { peak: 0.09, decay: 3.2 }); }
        if (!(pos % 2 === 1 && Math.random() < 0.3)) piano(chord[ARP[pos]] + 12, nextT, (pos % 4 === 0 ? 0.95 : 0.6) + Math.random() * 0.15);
        nextT += BEAT / 2;
        step = (step + 1) % 32;
      }
    }
    function noise({ t = 0, dur = 0.5, peak = 0.15, type = "bandpass", f = 800, f2 = null, q = 0.8 } = {}) {
      const at = ctx.currentTime + t;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, at);
      if (f2) fl.frequency.exponentialRampToValueAtTime(f2, at + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + dur * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      src.connect(fl); fl.connect(g); g.connect(sfxBus); src.start(at); src.stop(at + dur + 0.05);
    }
    const ok = () => on && ctx;
    const sfx = {
      chime(i = 0) {
        if (!ok()) return;
        const f = mtof([74, 76, 78, 81, 83, 86, 88][i % 7]);
        voice(f, ctx.currentTime, { peak: 0.06, decay: 2.2, bus: sfxBus });
        voice(f * 2.76, ctx.currentTime, { peak: 0.012, decay: 1, bus: sfxBus });
      },
      sparkle() { if (ok()) [86, 90, 93, 98].forEach((m, i) => voice(mtof(m), ctx.currentTime + i * 0.07, { peak: 0.035, decay: 1.2, bus: sfxBus })); },
      whoosh() { if (ok()) noise({ dur: 1.1, peak: 0.05, f: 260, f2: 2200 }); },
      puff() { if (ok()) noise({ dur: 0.4, peak: 0.16, type: "lowpass", f: 900, f2: 180 }); },
      boom() {
        if (!ok()) return;
        voice(90, ctx.currentTime, { peak: 0.12, decay: 0.8, bus: sfxBus, to: 40 });
        noise({ dur: 1.2, peak: 0.05, type: "lowpass", f: 1200, f2: 140 });
        noise({ t: 0.15, dur: 1, peak: 0.02, type: "highpass", f: 5000 });
      }
    };
    async function start() {
      if (!ctx && !init()) { toast("Sound isn't supported on this browser"); return; }
      await ctx.resume();
      on = true;
      if (C.music && C.music.src) {
        if (!audio) { audio = new Audio(C.music.src); audio.loop = true; audio.volume = 0.5; }
        audio.play().catch(() => toast("Couldn't play the music file"));
      } else {
        musicBus.gain.cancelScheduledValues(ctx.currentTime);
        musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime);
        musicBus.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
        nextT = ctx.currentTime + 0.1;
        clearInterval(timer);
        schedule();
        timer = setInterval(schedule, 150);
      }
      render();
    }
    function stop() {
      on = false;
      if (audio) audio.pause();
      if (ctx) {
        musicBus.gain.cancelScheduledValues(ctx.currentTime);
        musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime);
        musicBus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
        setTimeout(() => { if (!on) clearInterval(timer); }, 900);
      }
      render();
    }
    function render() {
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("aria-label", on ? "Pause music" : "Play soft music");
    }
    btn.addEventListener("click", () => (on ? stop() : start()));
    return { ...sfx, start, get on() { return on; } };
  })();

  /* ───────── Ambient glow particles (background) ───────── */
  const Ambient = (() => {
    const cv = $("#ambient"), ctx = cv.getContext("2d");
    let W, H, parts = [], sprites = {}, palette = ["#E9CF9B", "#C9BDF5", "#FBF6EC"], last = 0;
    function sprite(color) {
      if (sprites[color]) return sprites[color];
      const s = document.createElement("canvas");
      s.width = s.height = 64;
      const g = s.getContext("2d");
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, color); grd.addColorStop(0.25, color + "aa"); grd.addColorStop(1, color + "00");
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
      return (sprites[color] = s);
    }
    function spawn(p = {}) {
      return Object.assign(p, {
        x: rand(0, W), y: p.y != null ? p.y : rand(0, H), r: rand(2, 9), vy: rand(-0.12, -0.42), ph: rand(0, 6.28),
        a: rand(0.15, 0.6), c: palette[(Math.random() * palette.length) | 0]
      });
    }
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(70, (W * H) / 16000));
      parts = Array.from({ length: n }, () => spawn({}));
      if (RM) draw(0);
    }
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        if (!RM) {
          p.y += p.vy;
          p.x += Math.sin(t * 0.0004 + p.ph) * 0.15;
          if (p.y < -20) spawn(Object.assign(p, { y: H + 20 }));
        }
        ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(t * 0.0012 + p.ph));
        const s = p.r * 2;
        ctx.drawImage(sprite(p.c), p.x - s, p.y - s, s * 2, s * 2);
      }
      ctx.globalAlpha = 1;
    }
    function loop(t) {
      if (t - last > 33) { draw(t); last = t; }
      requestAnimationFrame(loop);
    }
    addEventListener("resize", resize);
    resize();
    if (!RM) requestAnimationFrame(loop);
    return {
      tint(colors) {
        palette = colors;
        parts.forEach((p) => { if (Math.random() < 0.7) p.c = colors[(Math.random() * colors.length) | 0]; });
      }
    };
  })();

  /* ───────── Celebration particles ───────── */
  const FX = (() => {
    const cv = $("#fx"), ctx = cv.getContext("2d");
    const COLORS = ["#E9CF9B", "#F6E3B8", "#FBF6EC", "#C9BDF5", "#C79A55"];
    let W, H, parts = [], running = false;
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    addEventListener("resize", resize);
    resize();
    const k = () => (RM ? 0.25 : W < 600 ? 0.6 : 1);
    const pick = (a) => a[(Math.random() * a.length) | 0];
    function confetti(x, y, count = 90, power = 1) {
      const n = Math.round(count * k());
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + rand(-1.05, 1.05), v = rand(5, 12) * power;
        parts.push({ t: "c", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.22, d: 0.985, life: rand(140, 220), age: 0,
          w: rand(4, 9), h: rand(2, 4), rot: rand(0, 6.28), vr: rand(-0.2, 0.2), c: pick(COLORS) });
      }
      start();
    }
    function firework(x = rand(W * 0.15, W * 0.85), y = rand(H * 0.1, H * 0.4), size = 1) {
      const c1 = pick(["#E9CF9B", "#F6E3B8", "#C9BDF5"]);
      const n = Math.round(70 * size * (RM ? 0.3 : 1));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + rand(-0.04, 0.04), v = rand(1.4, 5.4) * size;
        parts.push({ t: "f", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.045, d: 0.963, life: rand(70, 110), age: 0, r: rand(1, 2.1), c: Math.random() < 0.25 ? "#FFFFFF" : c1 });
      }
      start();
    }
    function sparkle(x, y, n = 36) {
      const count = Math.round(n * k());
      for (let i = 0; i < count; i++) {
        const a = rand(0, 6.28), v = rand(0.3, 2.4);
        parts.push({ t: "f", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5, g: -0.004, d: 0.97, life: rand(70, 130), age: 0, r: rand(0.7, 1.8), c: pick(["#E9CF9B", "#F6E3B8", "#FFFFFF"]) });
      }
      start();
    }
    let shows = [];
    function show(ms, every = 600) {
      if (RM) { firework(W / 2, H * 0.3); return; }
      const end = Date.now() + ms;
      const t = setInterval(() => {
        if (Date.now() > end) { clearInterval(t); return; }
        firework(); Sound.boom();
      }, every);
      shows.push(t);
    }
    // Stops any running firework shows (called when the scene changes).
    function halt() { shows.forEach(clearInterval); shows = []; }
    function start() { if (!running) { running = true; requestAnimationFrame(tick); } }
    function tick() {
      ctx.clearRect(0, 0, W, H);
      parts = parts.filter((p) => p.age < p.life && p.y < H + 40);
      for (const p of parts) {
        p.age++;
        p.vx *= p.d; p.vy = p.vy * p.d + p.g;
        p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = Math.min(1, (p.life - p.age) / 40);
        if (p.t === "c") {
          p.rot += p.vr;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.age * 0.1));
          ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        } else {
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = p.c; ctx.shadowColor = p.c; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
          ctx.shadowBlur = 0; ctx.globalCompositeOperation = "source-over";
        }
      }
      ctx.globalAlpha = 1;
      if (parts.length) requestAnimationFrame(tick);
      else { running = false; ctx.clearRect(0, 0, W, H); }
    }
    const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    return { confetti, firework, sparkle, show, halt, center };
  })();

  /* ───────── Timelines (a new scene cancels the previous one) ───────── */
  class Cancelled extends Error {}
  let runId = 0;
  function timeline() {
    const id = ++runId;
    const alive = () => id === runId;
    return {
      alive,
      wait: (ms) => new Promise((res, rej) => setTimeout(() => (alive() ? res() : rej(new Cancelled())), ms)),
      until: (el, ev = "click") => new Promise((res, rej) => el.addEventListener(ev, (e) => (alive() ? res(e) : rej(new Cancelled())), { once: true })),
      race: (...ps) => Promise.race(ps)
    };
  }

  /* ───────── 01 · A Special Day ───────── */
  // Glossy balloon with a highlight and a soft string.
  let balloonId = 0;
  function balloonSVG(c1, c2) {
    const id = "bl" + ++balloonId;
    return `<svg viewBox="0 0 60 130" xmlns="http://www.w3.org/2000/svg">
<defs><radialGradient id="${id}" cx="36%" cy="30%" r="72%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs>
<path d="M30 76 C27 90 34 100 29 112 C26 120 31 126 30 130" stroke="rgba(246,227,184,.45)" stroke-width="1" fill="none"/>
<path d="M30 3 C48 3 57 19 57 34 C57 53 43 68 30 72 C17 68 3 53 3 34 C3 19 12 3 30 3Z" fill="url(#${id})"/>
<path d="M26.5 71.5 L33.5 71.5 L30 77Z" fill="${c2}"/>
<ellipse cx="19" cy="22" rx="6" ry="11" fill="#fff" opacity=".38" transform="rotate(-24 19 22)"/>
<ellipse cx="23" cy="40" rx="2" ry="3" fill="#fff" opacity=".25"/>
</svg>`;
  }
  const s1 = {
    el: $("#s1"),
    build(bEl = $("#balloons"), lEl = $("#lights")) {
      // Balloon clusters on both sides: [left %, bottom %, size px, colour pair, bob delay]
      const PAL = { gold: ["#FFF1CC", "#D9A85A"], lav: ["#E7DEFF", "#9D8CE6"], ivory: ["#FFFFFF", "#E6D9BF"], blue: ["#DCE8FF", "#6F8FE8"], rose: ["#FFE3D6", "#D69A86"] };
      const specs = [
        [-4, 30, 74, "gold", 0], [6, 14, 62, "lav", -1.2], [-2, 4, 56, "ivory", -2.1], [12, 34, 48, "blue", -.6], [9, 46, 40, "rose", -1.8],
        [96, 32, 72, "lav", -.4], [86, 16, 62, "gold", -1.5], [94, 5, 54, "blue", -2.4], [82, 38, 46, "ivory", -1], [90, 48, 40, "rose", -2]
      ];
      bEl.innerHTML = specs.map(([x, b, size, col, d], i) =>
        `<span class="balloon" style="left:${x}%;bottom:${b}%;--s:${size}px;--d:${d}s;--i:${i}">${balloonSVG(...PAL[col])}</span>`).join("");
      // Two swags of fairy lights across the top.
      const n = 26, bulbs = [], cols = ["#F6E3B8", "#E9CF9B", "#C9BDF5", "#FFFFFF"];
      let path = "";
      for (let k = 0; k < 2; k++) {
        const x0 = k * 50;
        path += `M${x0} 4 Q ${x0 + 25} 34 ${x0 + 50} 4 `;
        for (let j = 0; j <= n / 2; j++) {
          if (k && !j) continue;
          const f = j / (n / 2), x = x0 + f * 50, y = 4 + 30 * 2 * f * (1 - f);
          bulbs.push(`<i style="left:${x}%;top:${y}px;--c:${cols[(j + k) % cols.length]};--t:${(Math.random() * 2).toFixed(2)}s"></i>`);
        }
      }
      lEl.innerHTML = `<svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="rgba(246,227,184,.35)" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>${bulbs.join("")}`;
    },
    reset() {
      $("#s1Tag").textContent = "";
      $("#s1Date").innerHTML = "";
      $("#s1Greet").innerHTML = "";
      $("#s1Name").innerHTML = "";
      $("#s1Name").classList.remove("shine");
      $("#s1Sub").innerHTML = "";
      ["#s1L1", "#s1L2", "#beginWrap"].forEach((s) => $(s).classList.remove("show"));
      $("#miniCake").classList.remove("show");
      $("#balloons").classList.remove("up");
      $("#lights").classList.remove("on");
      $("#beginTxt").textContent = C.open.begin;
    },
    async play(T) {
      await T.wait(400);
      $("#lights").classList.add("on");
      await T.wait(300);
      const tag = $("#s1Tag");
      for (const ch of C.open.tag) { tag.textContent += ch; await T.wait(RM ? 0 : 26); }
      await T.wait(200);
      $("#s1Date").innerHTML = [...C.open.date].map((c, i) => `<span class="dg"><span style="--i:${i}">${esc(c)}</span></span>`).join("");
      Sound.chime(0);
      await T.wait(700);
      $("#miniCake").classList.add("show");
      Sound.chime(2);
      await T.wait(700);
      $("#s1Greet").innerHTML = words(C.open.greeting);
      await T.wait(450);
      $("#s1Name").innerHTML = chars(C.open.name);
      await T.wait(C.open.name.length * 42 + 700);
      $("#s1Name").textContent = C.open.name;
      $("#s1Name").classList.add("shine");
      // The celebration moment: balloons float up, confetti from both corners.
      $("#balloons").classList.add("up");
      FX.sparkle(...FX.center($("#s1Name")), 50);
      FX.confetti(innerWidth * 0.08, innerHeight, 70, 1.3);
      FX.confetti(innerWidth * 0.92, innerHeight, 70, 1.3);
      Sound.sparkle();
      await T.wait(500);
      $("#s1Sub").innerHTML = words(C.open.sub);
      await T.wait(1300);
      $("#s1L1").innerHTML = esc(C.open.lines[0]); $("#s1L1").classList.add("show");
      await T.wait(1400);
      $("#s1L2").innerHTML = esc(C.open.lines[1]); $("#s1L2").classList.add("show");
      await T.wait(1000);
      $("#beginWrap").classList.add("show");
      await T.until($("#beginBtn"));
      if ($("#musicOpt").checked && !Sound.on) Sound.start();
      FX.sparkle(...FX.center($("#beginBtn")), 40);
      await T.wait(250);
      goTo(1, $("#beginBtn"));
    }
  };

  /* ───────── 02 · An Unexpected Connection ───────── */
  const CH_ICONS = [
    '<path d="M4 6h16v10H10l-4 3.5V16H4z"/><path d="M8 10h8M8 13h5"/>',
    '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r=".8" fill="currentColor"/>',
    '<path d="M12 3.6a8.4 8.4 0 0 0-7.3 12.6L3.6 20.4l4.3-1.1A8.4 8.4 0 1 0 12 3.6z"/><path d="M9.2 8.8c.3 2.8 2.6 5.3 5.6 5.9"/>',
    '<path d="M12 4c3.2 0 5 2.4 5 5.4v2.2l1.8.9c-.4.8-1.4 1-2.2 1.2.5 1.3 1.9 2 3.2 2.3-.5.9-2.3.9-3.4 1.4-.4 1.3-2.4 2.2-4.4 2.2s-4-.9-4.4-2.2c-1.1-.5-2.9-.5-3.4-1.4 1.3-.3 2.7-1 3.2-2.3-.8-.2-1.8-.4-2.2-1.2L7 11.6V9.4C7 6.4 8.8 4 12 4z"/>',
    '<path d="M12 3.5l2.4 5.1 5.6.7-4.1 3.9 1 5.5L12 16l-4.9 2.7 1-5.5L4 9.3l5.6-.7z"/>'
  ];
  const s2 = {
    el: $("#s2"),
    reset() {
      const B = C.connection;
      $("#beats").className = "beats";
      $("#beats").innerHTML = B.beats.map((b) => `<div class="beat">${esc(b)}</div>`).join("");
      ["#s2Card", "#s2Line", "#channels", "#s2Quote"].forEach((s) => $(s).classList.remove("show"));
      $("#chNodes").innerHTML = B.channels.map((c, i) => `
        <li class="ch-node ${i === B.channels.length - 1 ? "gold" : ""}"><span class="ch-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${CH_ICONS[i] || CH_ICONS[0]}</svg></span><span class="ch-lbl">${esc(c)}</span></li>`).join("");
      $("#chFill").style.width = "0";
      $("#chSpark").style.cssText = "left:0;opacity:0";
      $("#s2Next").classList.remove("show");
    },
    async play(T) {
      await T.wait(700);
      for (const [i, b] of $$(".beat").entries()) {
        b.classList.add("show");
        Sound.chime(i + 1);
        await T.wait(1000);
      }
      await T.wait(400);
      $("#beats").classList.add("compact");
      await T.wait(700);
      $("#s2Card").classList.add("show");
      $("#s2Line").innerHTML = words(C.connection.line);
      $("#s2Line").classList.add("show");
      await T.wait(3000);
      $("#channels").classList.add("show");
      await T.wait(500);
      const nodes = $$(".ch-node"), n = nodes.length;
      for (const [i, node] of nodes.entries()) {
        const pct = (i / (n - 1)) * 100;
        $("#chFill").style.width = pct + "%";
        $("#chSpark").style.cssText = `left:${pct}%;opacity:1`;
        await T.wait(i ? 650 : 200);
        node.classList.add("on");
        Sound.chime(i + 2);
        if (i === n - 1) { FX.sparkle(...FX.center($(".ch-ic", node)), 40); Sound.sparkle(); }
      }
      $("#chSpark").style.opacity = "0";
      await T.wait(900);
      $("#s2Quote").innerHTML = words(C.connection.quote);
      $("#s2Quote").classList.add("show");
      await T.wait(2400);
      $("#s2Next").classList.add("show");
      await T.until($("#s2Next"));
      goTo(2, $("#s2Next"));
    }
  };

  /* ───────── 03 · Three Meetings ───────── */
  const MEET_ICONS = {
    ticket: '<path d="M4 9h22v4a2.5 2.5 0 0 0 0 5v4H4v-4a2.5 2.5 0 0 0 0-5z"/><path d="M19 10v11"/>',
    lake: '<circle cx="15" cy="12" r="4"/><path d="M3 18h24"/><path d="M5 22.5q2.5-2 5 0t5 0 5 0 5 0"/>',
    campus: '<path d="M4 25h22M6 25V15h18v10"/><path d="M5 15l10-8 10 8"/><path d="M10 18v5M15 18v5M20 18v5"/>',
    pen: '<path d="M20 5l5 5-13 13H7v-5z"/><path d="M17 8l5 5"/>'
  };
  const s3 = {
    el: $("#s3"),
    build() {
      const P = C.meetings.places;
      const r1 = "M40 48 C110 14 186 26 252 70", r2 = "M300 164 C320 128 292 94 252 70";
      $("#map").innerHTML = `
<svg viewBox="0 0 360 190" role="img" aria-label="${esc(P.a)} and ${esc(P.b)} meeting in ${esc(P.c)}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g1" x1="0" x2="1"><stop offset="0" stop-color="#C9BDF5"/><stop offset="1" stop-color="#E9CF9B"/></linearGradient>
    <linearGradient id="g2" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="#C9BDF5"/><stop offset="1" stop-color="#E9CF9B"/></linearGradient>
    <radialGradient id="cg"><stop offset="0" stop-color="#FFF6DE"/><stop offset=".4" stop-color="#E9CF9B"/><stop offset="1" stop-color="#E9CF9B" stop-opacity="0"/></radialGradient>
  </defs>
  <path d="${r1}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="1" stroke-dasharray="2 5"/>
  <path d="${r2}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="1" stroke-dasharray="2 5"/>
  <path class="route" d="${r1}" stroke="url(#g1)" pathLength="1"/>
  <path class="route r2" d="${r2}" stroke="url(#g2)" pathLength="1"/>
  <g class="city c1" transform="translate(40 48)"><circle r="3.5" fill="#C9BDF5"/><circle r="8" fill="none" stroke="#C9BDF5" stroke-opacity=".4"/></g>
  <g class="city c2" transform="translate(300 164)"><circle r="3.5" fill="#C9BDF5"/><circle r="8" fill="none" stroke="#C9BDF5" stroke-opacity=".4"/></g>
  <g class="city c3" transform="translate(252 70)"><circle class="pulse" r="9" fill="none" stroke="#E9CF9B"/><circle class="pulse p2" r="9" fill="none" stroke="#E9CF9B"/><circle r="12" fill="url(#cg)"/><circle r="3.6" fill="#FFF6DE"/></g>
  <circle class="comet" r="3" fill="url(#cg)"><animateMotion id="cm1" dur="2.2s" begin="indefinite" fill="freeze" path="${r1}" calcMode="spline" keyTimes="0;1" keySplines=".45 0 .2 1"/></circle>
  <circle class="comet" r="3" fill="url(#cg)"><animateMotion id="cm2" dur="2s" begin="indefinite" fill="freeze" path="${r2}" calcMode="spline" keyTimes="0;1" keySplines=".45 0 .2 1"/></circle>
  <g font-family="Inter, sans-serif">
    <g class="city c1"><text x="26" y="74" font-size="12.5" font-weight="500" fill="#EEF0FA">${esc(P.a)}</text><text x="26" y="88" font-size="8.5" fill="#C9BDF5" font-family="JetBrains Mono, monospace">${esc(P.aWho)}</text></g>
    <g class="city c2"><text x="286" y="168" text-anchor="end" font-size="12.5" font-weight="500" fill="#EEF0FA">${esc(P.b)}</text><text x="286" y="182" text-anchor="end" font-size="8.5" fill="#C9BDF5" font-family="JetBrains Mono, monospace">${esc(P.bWho)}</text></g>
    <g class="city c3"><text x="238" y="98" text-anchor="end" font-size="13.5" font-weight="500" fill="#F6E3B8">${esc(P.c)}</text><text x="238" y="111" text-anchor="end" font-size="8.5" fill="#E9CF9B" font-family="JetBrains Mono, monospace">${esc(P.cWho)}</text></g>
  </g>
</svg>`;
      $("#meets").innerHTML = C.meetings.list.map((m) => `
        <li class="meet ${m.pending ? "pending" : ""}">
          <span class="yr">${esc(m.year)}</span>
          <span class="ic"><svg class="draw-ic" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${MEET_ICONS[m.icon] || ""}</svg></span>
          <span class="tx">${esc(m.text)}${m.note ? `<small>${esc(m.note)}${m.pending ? '<span class="caret"></span>' : ""}</small>` : ""}</span>
        </li>`).join("");
    },
    reset() {
      this.el.classList.remove("go", "met");
      $$(".meet").forEach((m) => m.classList.remove("show"));
      $("#s3Title").innerHTML = "";
      ["#s3Q1", "#s3Q2"].forEach((s) => $(s).classList.remove("show", "gone"));
      $("#s3Next").classList.remove("show");
    },
    async play(T) {
      $("#s3Title").innerHTML = C.meetings.title.map((t, i) => `<span>${words(t, i * 250)}</span>`).join("");
      await T.wait(900);
      this.el.classList.add("go");
      try { $("#cm1").beginElement(); $("#cm2").beginElement(); } catch (e) { /* no SMIL: routes still draw */ }
      await T.wait(2400);
      this.el.classList.add("met");
      Sound.chime(4);
      FX.sparkle(...FX.center($(".city.c3 circle:last-child")), 30);
      await T.wait(600);
      for (const [i, m] of $$(".meet").entries()) {
        m.classList.add("show");
        Sound.chime(i);
        await T.wait(700);
      }
      await T.wait(500);
      const q1 = $("#s3Q1"), q2 = $("#s3Q2");
      q1.innerHTML = words(C.meetings.quotes[0]);
      q1.classList.add("show");
      await T.wait(3600);
      q1.classList.add("gone");
      await T.wait(600);
      q2.innerHTML = words(C.meetings.quotes[1]);
      q2.classList.add("show");
      await T.wait(2200);
      $("#s3Next").classList.add("show");
      await T.until($("#s3Next"));
      goTo(3, $("#s3Next"));
    }
  };

  /* ───────── 04 · The Person Behind Mr. ChatGPT ───────── */
  const s4 = {
    el: $("#s4"),
    build() {
      const box = $("#pImg");
      box.textContent = "GS";
      if (!C.portrait) return;
      const img = new Image();
      img.alt = "";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.onload = () => { box.textContent = ""; box.appendChild(img); };
      img.src = C.portrait;
    },
    reset() {
      const P = C.person;
      $("#portrait").classList.remove("show");
      $("#promptTxt").textContent = "";
      $("#traits").className = "traits";
      $("#traits").innerHTML = P.lines.map((l) => `<li>${esc(l).replace(/\*(.+?)\*/g, "<em>$1</em>")}</li>`).join("");
      $("#engineer").className = "engineer gone";
      $("#engQuote").innerHTML = "";
      $("#proud").classList.remove("show");
      $("#s4Next").classList.remove("show");
    },
    async play(T) {
      await T.wait(500);
      $("#portrait").classList.add("show");
      await T.wait(800);
      for (const ch of C.person.prompt) { $("#promptTxt").textContent += ch; await T.wait(RM ? 0 : 38); }
      await T.wait(500);
      const items = $$("#traits li");
      for (const [i, li] of items.entries()) {
        items.forEach((x, j) => x.classList.toggle("dim", j < i && i < items.length - 1));
        li.classList.add("show");
        Sound.chime(i);
        await T.wait(i === items.length - 1 ? 2200 : 1150);
      }
      items.forEach((x) => x.classList.remove("dim"));
      Sound.sparkle();
      await T.wait(1200);
      $("#traits").classList.add("gone");
      await T.wait(500);
      $("#engQuote").innerHTML = words(C.person.engineer);
      $("#engineer").className = "engineer show";
      await T.wait(3200);
      $("#proud").textContent = C.person.proud;
      $("#proud").classList.add("show");
      Sound.chime(5);
      await T.wait(2200);
      $("#s4Next").classList.add("show");
      await T.until($("#s4Next"));
      goTo(4, $("#s4Next"));
    }
  };

  /* ───────── 05 · A Birthday Wish ───────── */
  const s5 = {
    el: $("#s5"),
    reset() {
      const W = C.wish;
      $("#wishTitle").innerHTML = "";
      $("#pages").innerHTML = W.pages.map((pg, i) => `<div class="page gone ${i === W.pages.length - 1 ? "final" : ""}">${pg.map(() => "<p></p>").join("")}</div>`).join("");
      $("#pdots").innerHTML = W.pages.map(() => "<i></i>").join("");
      $("#sig").textContent = W.signature;
      $("#sig").classList.remove("show");
      $("#tapHint").style.opacity = "";
      $("#s5Next").classList.remove("show");
    },
    async play(T) {
      const W = C.wish, pages = $$(".page"), dots = $$("#pdots i");
      await T.wait(400);
      $("#wishTitle").innerHTML = words(W.title);
      Sound.chime(3);
      await T.wait(1400);
      for (const [i, pg] of pages.entries()) {
        if (i) { pages[i - 1].classList.add("gone"); await T.wait(600); }
        $$("p", pg).forEach((p, j) => { p.innerHTML = words(W.pages[i][j], j * 900); });
        pg.classList.remove("gone");
        dots.forEach((d, j) => d.classList.toggle("on", j === i));
        if (i === pages.length - 1) break;
        const count = W.pages[i].join(" ").split(" ").length;
        await T.race(T.wait(2600 + count * 240), T.wait(1400).then(() => T.until(this.el)));
      }
      $("#tapHint").style.opacity = "0";
      await T.wait(1400);
      $("#sig").classList.add("show");
      Sound.sparkle();
      await T.wait(1800);
      $("#s5Next").classList.add("show");
      await T.until($("#s5Next"));
      goTo(5, $("#s5Next"));
    }
  };

  /* ───────── A quick confirmation (Yes is the only way through) ───────── */
  const sAsk = {
    el: $("#sAsk"),
    active: false,
    dodges: 0,
    lastDodge: 0,
    tx: 0,
    ty: 0,
    placeNo(x, y) {
      this.tx = x; this.ty = y;
      $("#askNo").style.transform = x || y ? `translate(${x}px, ${y}px)` : "";
    },
    // Moves No somewhere else on screen, away from Yes.
    dodge() {
      if (!this.active || Date.now() - this.lastDodge < 250) return;
      this.lastDodge = Date.now();
      const no = $("#askNo"), yes = $("#askYes");
      const r = no.getBoundingClientRect(), y = yes.getBoundingClientRect();
      const baseX = r.left - this.tx, baseY = r.top - this.ty;
      const pad = 16, minY = Math.max(90, baseY - 180), maxY = Math.min(innerHeight - r.height - 70, baseY + 150);
      let best = null;
      for (let k = 0; k < 14; k++) {
        const nx = rand(pad, innerWidth - r.width - pad), ny = rand(minY, maxY);
        const d = Math.hypot(nx + r.width / 2 - (y.left + y.width / 2), ny + r.height / 2 - (y.top + y.height / 2));
        const moved = Math.hypot(nx - r.left, ny - r.top);
        if (d > 120 && moved > 80) { best = [nx, ny]; break; }
        if (!best) best = [nx, ny];
      }
      this.placeNo(best[0] - baseX, best[1] - baseY);
      const N = C.confirm.nope;
      $("#askNope").textContent = N[this.dodges % N.length];
      $("#askNope").classList.add("show");
      this.dodges++;
      Sound.whoosh();
      if (this.dodges >= 3) { yes.classList.add("eager"); no.classList.add("tiny"); }
    },
    reset() {
      this.active = false;
      this.dodges = 0;
      this.placeNo(0, 0);
      $("#askTagTxt").textContent = C.confirm.tag;
      $("#askTag").style.opacity = "";
      $("#askQ").innerHTML = "";
      $("#askQ").classList.remove("gone");
      $("#askReact").className = "ask-react";
      $("#askDone").classList.remove("show");
      $$("#askDone > *").forEach((el) => { el.classList.remove("show"); el.innerHTML = ""; });
      $("#askBtns").classList.add("off");
      $("#askYes").className = "ask-yes";
      $("#askNo").className = "ask-no";
      $("#askNope").textContent = "";
      $("#askNope").classList.remove("show");
      $("#askNext").textContent = C.confirm.next;
      $("#askNext").classList.remove("show");
      $("#askSkip").hidden = false;
    },
    async play(T) {
      const Q = C.confirm.questions, q = $("#askQ"), react = $("#askReact"), yes = $("#askYes");
      await T.wait(700);
      for (const [i, item] of Q.entries()) {
        $("#askStep").textContent = `${i + 1}/${Q.length}`;
        this.placeNo(0, 0);
        this.dodges = 0;
        yes.className = "ask-yes";
        $("#askNo").className = "ask-no";
        $("#askNope").classList.remove("show");
        q.innerHTML = words(item.q);
        q.classList.remove("gone");
        Sound.chime(i);
        await T.wait(700);
        $("#askBtns").classList.remove("off");
        this.active = true;
        await T.until(yes);
        this.active = false;
        yes.classList.remove("eager");
        yes.classList.add("pop");
        Sound.sparkle();
        FX.sparkle(...FX.center(yes), 34);
        await T.wait(250);
        $("#askBtns").classList.add("off");
        $("#askNope").classList.remove("show");
        q.classList.add("gone");
        for (const line of item.after) {
          await T.wait(450);
          react.textContent = line;
          react.className = "ask-react show";
          Sound.chime(i + 3);
          await T.wait(1700);
          react.className = "ask-react gone";
        }
        await T.wait(500);
        react.className = "ask-react";
      }
      // All four Yeses.
      const D = C.confirm.done;
      $("#askSkip").hidden = true;
      $("#askTag").style.opacity = "0";
      $("#askDone").classList.add("show");
      FX.confetti(innerWidth / 2, innerHeight * 0.55, 170, 1.25);
      FX.confetti(innerWidth * 0.1, innerHeight, 70, 1.35);
      FX.confetti(innerWidth * 0.9, innerHeight, 70, 1.35);
      Sound.sparkle();
      const seq = [["#doneStatus", esc(D.status), 900], ["#doneTitle", words(D.title), 1700], ["#doneLine", esc(D.line), 2600], ["#doneLucky", esc(D.lucky), 1300], ["#doneFrom", esc(D.from), 1300]];
      for (const [k, [sel, html, pause]] of seq.entries()) {
        $(sel).innerHTML = html;
        $(sel).classList.add("show");
        Sound.chime(k + 1);
        await T.wait(pause);
      }
      $("#askNext").classList.add("show");
      await T.until($("#askNext"));
      goTo(6, $("#askNext"));
    }
  };
  {
    const no = $("#askNo");
    no.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") sAsk.dodge(); });
    no.addEventListener("pointerdown", (e) => { e.preventDefault(); sAsk.dodge(); });
    no.addEventListener("click", (e) => { e.preventDefault(); sAsk.dodge(); });
    $("#askSkip").addEventListener("click", () => goTo(6, $("#askSkip")));
  }

  /* ───────── 06 · The Birthday Moment ───────── */
  const s6 = {
    el: $("#s6"),
    done: false,
    reset() {
      this.done = false;
      this.el.classList.remove("done");
      $("#s6Hint").textContent = C.finale.hint;
      $("#s6Hint").classList.remove("show");
      $("#candles").innerHTML = [1, 2, 3].map((n) => `<button class="candle" type="button" aria-label="Blow out candle ${n}"><span class="flame"></span><span class="smoke"></span></button>`).join("");
      $$("#finalCopy > *").forEach((el) => el.classList.remove("show"));
      $("#fToast").textContent = "";
      $("#fTitle").textContent = "";
      $("#fCheer").textContent = "";
      $("#fFrom").textContent = "";
      $("#balloons6").classList.remove("up");
      $("#lights6").classList.remove("on");
    },
    async play(T) {
      $("#lights6").classList.add("on");
      await T.wait(300);
      $("#balloons6").classList.add("up");
      await T.wait(600);
      $("#s6Hint").classList.add("show");
      await new Promise((res, rej) => {
        const onTap = (e) => {
          if (!T.alive()) { $("#candles").removeEventListener("click", onTap); return rej(new Cancelled()); }
          const c = e.target.closest(".candle");
          if (!c || c.classList.contains("out")) return;
          c.classList.add("out");
          Sound.puff();
          if (!$$(".candle:not(.out)").length) { $("#candles").removeEventListener("click", onTap); res(); }
        };
        $("#candles").addEventListener("click", onTap);
      });
      await T.wait(700);
      this.done = true;
      this.el.classList.add("done");
      Sound.sparkle();
      FX.confetti(...FX.center($("#cake")), 110, 1.1);
      FX.show(5200, 700);
      await T.wait(1300);
      const F = C.finale, seq = [["#fToast", F.toast, 3400], ["#fTitle", F.title, 1500], ["#fCheer", F.cheer, 1200], ["#fFrom", F.from, 1400]];
      for (const [i, [sel, text, pause]] of seq.entries()) {
        // Emojis keep their own colours inside the gold-sheen title.
        $(sel).innerHTML = esc(text).replace(/ (?=\p{Extended_Pictographic})/gu, "&nbsp;").replace(/(\p{Extended_Pictographic}\uFE0F?)/gu, '<span class="emo">$1</span>');
        $(sel).classList.add("show");
        Sound.chime(i + 2);
        await T.wait(pause);
      }
      $("#replay").classList.add("show");
      FX.show(16000, 2400);
    }
  };
  $("#s6").addEventListener("click", (e) => {
    if (!s6.done || e.target.closest("button")) return;
    FX.firework(e.clientX, e.clientY, 0.8);
    Sound.boom();
  });
  $("#replay").addEventListener("click", () => goTo(0, $("#replay")));

  /* ───────── Scene switching ───────── */
  const scenes = [s1, s2, s3, s4, s5, sAsk, s6];
  const LABELS = ["A special day", "An unexpected connection", "Three meetings", "Mr. ChatGPT", "A birthday wish", "One quick question", "Make a wish"];
  const TINTS = [
    ["#E9CF9B", "#F6E3B8", "#C9BDF5"], ["#C9BDF5", "#9D8CE6", "#E9CF9B"], ["#C9BDF5", "#E9CF9B", "#FBF6EC"],
    ["#E9CF9B", "#F6E3B8", "#C9BDF5"], ["#E9CF9B", "#C9BDF5"], ["#C9BDF5", "#E9CF9B", "#F6E3B8"], ["#F6E3B8", "#E9CF9B", "#FBF6EC"]
  ];

  function goTo(i, from) {
    const prev = $(".scene.active");
    const next = scenes[i].el;
    FX.halt();
    scenes[i].reset();
    if (prev === next) prev.classList.remove("active");
    next.classList.add("active", "in");
    if (prev && prev !== next) prev.classList.add("out");
    setTimeout(() => {
      if (prev && prev !== next) { prev.classList.remove("active", "out"); if (prev.id === "countdown") prev.hidden = true; }
      next.classList.remove("in");
    }, 1300);
    document.body.classList.toggle("light", i === 4);
    document.body.classList.toggle("fx-back", i === 6);
    Ambient.tint(TINTS[i]);
    $("#hud").classList.add("on");
    $("#hudN").textContent = String(i + 1).padStart(2, "0");
    $("#hudT").textContent = LABELS[i];
    $("#hudFill").style.width = `${((i + 1) / scenes.length) * 100}%`;
    if (from && i) Sound.whoosh();
    const T = timeline();
    scenes[i].play(T).catch((e) => { if (!(e instanceof Cancelled)) console.error(e); });
  }

  // Enter / Space / → press whatever the scene is waiting on.
  document.addEventListener("keydown", (e) => {
    if (!["Enter", " ", "ArrowRight"].includes(e.key) || e.target.closest("button, input, label")) return;
    const act = $(".scene.active");
    if (!act) return;
    const b = act.querySelector(".next.show") || (act.id === "s1" && $("#beginWrap").classList.contains("show") && $("#beginBtn"));
    if (b) { e.preventDefault(); b.click(); }
    else if (act.id === "s5") { e.preventDefault(); act.click(); }
  });

  /* ───────── Side decorations: [x %, y %, html, rotate°, mobile?] ───────── */
  function buildDecor() {
    const bub = (c, right) => `<span class="bub-dc ${right ? "r" : ""}">${c}</span>`;
    const dots = '<span class="typing-dc"><i></i><i></i><i></i></span>';
    const mem = (icon, year) => `<span class="mem-dc"><svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${MEET_ICONS[icon]}</svg><b>${year}</b></span>`;
    const chip = (t) => `<span class="chip-dc">${esc(t)}</span>`;
    const spark = '<span class="spark-dc">✦</span>';
    const heart = (h) => `<span class="heart-dc">${h}</span>`;
    const q = '<span class="q-dc">?</span>';
    const gift = (a, b) => `<span class="gift-dc" style="--g1:${a};--g2:${b}"><i></i></span>`;
    const leaf = (flip) => `<span class="leaf-dc"><svg viewBox="0 0 150 150" style="transform:${flip}" fill="none" stroke="#C79A55" stroke-width="1.2" stroke-linecap="round" opacity=".75">
      <path d="M10 140 C40 110 70 80 140 12"/>
      ${[[30, 118, -40], [48, 98, -40], [66, 80, -40], [86, 60, -40], [106, 42, -40], [40, 106, 50], [60, 86, 50], [80, 66, 50], [100, 48, 50], [120, 30, 50]]
        .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="4.5" transform="rotate(${r} ${x} ${y})" fill="rgba(233,207,155,.25)"/>`).join("")}
      <circle cx="140" cy="12" r="3" fill="#E9CF9B"/></svg></span>`;
    const D = {
      s2: [[9, 24, bub("👋")], [15, 50, bub(dots), -4], [7, 76, bub("😂")], [91, 26, bub("💬", 1)], [85, 52, bub("✨", 1), 5], [92, 77, bub("🤝", 1)],
        [5, 92, spark, 0, 1], [95, 10, spark, 0, 1]],
      s3: [[6, 24, mem("ticket", "2024"), -8], [7, 74, mem("lake", "2025"), 6], [94, 26, mem("campus", "2026"), 7], [93, 76, mem("pen", "next"), -6],
        [4, 50, spark, 0, 1], [96, 52, spark, 0, 1]],
      s4: [[13, 26, chip("always there")], [8, 50, chip("listens")], [15, 74, chip("helps")], [87, 24, chip("cares")], [92, 50, chip("understands")], [86, 76, chip("my Mr. ChatGPT")],
        [6, 14, spark, 0, 1], [94, 88, spark, 0, 1]],
      s5: [[9, 13, leaf("none"), 0, 1], [91, 13, leaf("scaleX(-1)"), 0, 1], [9, 88, leaf("scaleY(-1)"), 0, 1], [91, 88, leaf("scale(-1,-1)"), 0, 1]],
      ask: [[10, 24, heart("🤍")], [16, 62, q, -10], [7, 82, heart("💛")], [90, 22, q, 12], [85, 58, heart("🤍")], [92, 82, spark],
        [8, 12, spark, 0, 1], [92, 90, heart("💛"), 0, 1]],
      s6: [[18, 86, gift("#B9A6EC", "#6E58B8")], [26, 90, gift("#F6E3B8", "#C79A55"), 6], [80, 88, gift("#9FC1FF", "#4D6FD8"), -5], [74, 91, gift("#FFFFFF", "#E2D3B6")],
        [6, 94, gift("#F6E3B8", "#C79A55"), 0, 1], [94, 94, gift("#B9A6EC", "#6E58B8"), 0, 1]]
    };
    $$("[data-decor]").forEach((box) => {
      box.innerHTML = (D[box.dataset.decor] || []).map(([x, y, html, r = 0, m = 0], i) =>
        `<span class="dc ${m ? "m" : ""}" style="--x:${x}%;--y:${y}%;--r:${r}deg;--i:${i};--d:${(-i * 0.9).toFixed(1)}s">${html}</span>`).join("");
    });
  }

  /* ───────── Countdown & preview ───────── */
  const params = new URLSearchParams(location.search);
  if (params.get("preview") === "1") store("mfg-preview", "1");
  if (params.get("preview") === "0") store("mfg-preview", null);
  const preview = store("mfg-preview") === "1";
  const forceCountdown = params.has("countdown") || params.has("midnight");
  let unlockTime = Date.parse(C.unlockAt);
  if (params.has("midnight")) unlockTime = Date.now() + 10000;

  function startCountdown() {
    const cd = $("#countdown");
    cd.hidden = false;
    cd.classList.add("active");
    $("#cdLine").textContent = C.countdown.line;
    const el = { d: $("#cdD"), h: $("#cdH"), m: $("#cdM"), s: $("#cdS") };
    const pad = (n) => String(n).padStart(2, "0");
    let timer;
    const tick = () => {
      const ms = unlockTime - Date.now();
      if (ms <= 0) {
        clearInterval(timer);
        Object.values(el).forEach((x) => (x.textContent = "00"));
        FX.sparkle(innerWidth / 2, innerHeight / 2, 80);
        setTimeout(() => goTo(0), 700);
        return;
      }
      const s = Math.floor(ms / 1000);
      el.d.textContent = pad(Math.floor(s / 86400));
      el.h.textContent = pad(Math.floor((s % 86400) / 3600));
      el.m.textContent = pad(Math.floor((s % 3600) / 60));
      el.s.textContent = pad(s % 60);
    };
    tick();
    timer = setInterval(tick, 1000);

    // Discreet preview switch: tap the date five times quickly.
    let taps = 0, tapTimer;
    $("#cdDate").addEventListener("click", () => {
      taps++;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(() => (taps = 0), 2500);
      if (taps >= 5) {
        store("mfg-preview", "1");
        toast("Preview mode on");
        setTimeout(() => { location.href = location.pathname; }, 800);
      }
    });
  }

  function init() {
    s1.build();
    s1.build($("#balloons6"), $("#lights6"));
    buildDecor();
    s3.build();
    s4.build();
    if (preview) {
      $("#dev").hidden = false;
      $("#dev").addEventListener("click", (e) => {
        const b = e.target.closest("[data-go]");
        if (b) { $("#countdown").hidden = true; goTo(+b.dataset.go, b); }
      });
      $("#exitPreview").addEventListener("click", () => { store("mfg-preview", null); location.href = location.pathname; });
    }
    if ((Date.now() < unlockTime && !preview) || forceCountdown) startCountdown();
    else goTo(0);
  }

  init();
})();
