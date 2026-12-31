/* Fondo de pantalla: una foto tuya o uno de los dibujos incluidos.
   La foto se reduce y se guarda solo en este teléfono (IndexedDB); no se sincroniza ni va en el respaldo.
   Lo usan las dos apps: cada una pone su nombre en data-store. */
const Wallpaper = (() => {
  'use strict';
  const STORE = (document.currentScript && document.currentScript.dataset.store) || 'app';
  const KEY = `wallpaper_${STORE}`;
  const DIMS = { poco: 0.32, medio: 0.52, mucho: 0.72 };

  // ---------------------------------------------------------------- dibujos incluidos
  const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 820" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
  const grad = (id, stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const stars = (n, h) => Array.from({ length: n }, (_, i) => `<circle cx="${(i * 97.3) % 400}" cy="${(i * 53.9) % h}" r="${0.5 + (i % 3) * 0.45}" fill="#fff" opacity="${0.35 + (i % 4) * 0.15}"/>`).join('');

  function city() {
    let out = `<defs>${grad('s', [[0, '#0b1030'], [0.6, '#3b1d63'], [1, '#c2456f']])}</defs><rect width="400" height="820" fill="url(#s)"/>${stars(70, 420)}<circle cx="300" cy="190" r="42" fill="#ffe9c4" opacity="0.92"/>`;
    [[520, '#251b4d', 37, 0.45], [610, '#161236', 53, 0.8]].forEach(([top, color, seed, lit], layer) => {
      let x = -10;
      for (let i = 0; x < 400; i += 1) {
        const w = 34 + ((i * seed) % 38);
        const y = top + ((i * seed * 7) % 110) - 40;
        out += `<rect x="${x}" y="${y}" width="${w}" height="${820 - y}" fill="${color}"/>`;
        for (let r = 0; r < 9; r += 1) {
          for (let c = 0; c * 11 + 14 < w; c += 1) {
            if ((r * 5 + c * 3 + i * 7 + layer) % 6 === 0) out += `<rect x="${x + 7 + c * 11}" y="${y + 12 + r * 17}" width="5" height="8" fill="#ffd36b" opacity="${lit}"/>`;
          }
        }
        x += w + 3;
      }
    });
    return wrap(out);
  }

  const PRESETS = [
    { key: 'atardecer', label: 'Atardecer', make: () => wrap(`<defs>${grad('s', [[0, '#1d1650'], [0.45, '#8a3b7c'], [0.72, '#f0785a'], [1, '#ffc46b']])}</defs><rect width="400" height="820" fill="url(#s)"/>${stars(36, 260)}<circle cx="200" cy="470" r="86" fill="#ffd98a"/><path d="M0 560 L80 450 L150 540 L235 420 L320 535 L400 470 V820 H0Z" fill="#6d2f6b"/><path d="M0 640 L95 520 L190 650 L285 545 L400 660 V820 H0Z" fill="#3d1d55"/><path d="M0 720 C90 670 170 750 260 700 S370 700 400 730 V820 H0Z" fill="#1a0f33"/>`) },
    { key: 'aurora', label: 'Aurora', make: () => wrap(`<defs>${grad('s', [[0, '#040a1c'], [0.7, '#0c2340'], [1, '#12374a']])}${grad('a', [[0, '#35e6a0'], [1, '#35e6a000']])}${grad('b', [[0, '#8d6bff'], [1, '#8d6bff00']])}</defs><rect width="400" height="820" fill="url(#s)"/>${stars(110, 600)}<path d="M-20 230 C80 130 150 300 250 190 S390 150 430 90 L430 330 C330 420 240 300 160 400 S20 420 -20 470Z" fill="url(#a)" opacity="0.65"/><path d="M-20 140 C70 90 170 220 270 110 S390 60 430 30 L430 220 C340 300 260 210 180 290 S30 300 -20 350Z" fill="url(#b)" opacity="0.6"/>${Array.from({ length: 22 }, (_, i) => { const x = i * 20 - 8; const h = 70 + ((i * 37) % 80); return `<path d="M${x} 820 L${x} ${770 - h / 3} L${x + 14} ${720 - h} L${x + 28} ${770 - h / 3} L${x + 28} 820Z" fill="#030711"/>`; }).join('')}`) },
    { key: 'ciudad', label: 'Ciudad', make: city },
    { key: 'discos', label: 'Discos', make: () => wrap(`<defs>${grad('s', [[0, '#0d0f18'], [1, '#161a2b']])}</defs><rect width="400" height="820" fill="url(#s)"/>${[[350, 150, 170, '#ff5a4f'], [20, 420, 200, '#4f8cff'], [380, 660, 185, '#ffc233'], [60, 800, 120, '#2fd27a']].map(([x, y, r, c]) => `<g fill="none" stroke="${c}"><circle cx="${x}" cy="${y}" r="${r}" stroke-width="30" opacity="0.55"/><circle cx="${x}" cy="${y}" r="${r * 0.68}" stroke-width="6" opacity="0.35"/><circle cx="${x}" cy="${y}" r="${r * 0.2}" stroke-width="12" opacity="0.5"/></g>`).join('')}`) },
  ];
  const urlOf = (p) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.make())}")`;

  // ---------------------------------------------------------------- versión en movimiento
  // Cada fondo se arma por capas; solo se mueven transform y opacity (lo hace la tarjeta gráfica).
  const svgBg = (body, fill) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 820" preserveAspectRatio="${fill ? 'none' : 'xMidYMid slice'}">${body}</svg>`)}")`.replace(/"/g, "'");
  const layer = (body, cls = '', style = '', fill = false) => `<i class="wl ${cls}" style="background-image:${svgBg(body, fill)};${style}"></i>`;
  const bit = (cls, style, text = '') => `<i class="${cls}" style="${style}">${text}</i>`;
  const rnd = (i, n) => { const v = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  const twinkles = (n, h) => Array.from({ length: n }, (_, i) => bit('wl-tw', `left:${(rnd(i, 1) * 96 + 2).toFixed(1)}%;top:${(rnd(i, 2) * h + 2).toFixed(1)}%;animation-duration:${(1.6 + rnd(i, 3) * 2.6).toFixed(2)}s;animation-delay:-${(rnd(i, 4) * 3).toFixed(2)}s`)).join('');
  const meteors = (list) => list.map(([x, y, dur, wait]) => bit('wl-meteor', `left:${x}%;top:${y}%;animation-duration:${dur}s;animation-delay:${wait}s`)).join('');

  function sunsetLive() {
    const sky = `<defs>${grad('s', [[0, '#1d1650'], [0.45, '#8a3b7c'], [0.72, '#f0785a'], [1, '#ffc46b']])}</defs><rect width="400" height="820" fill="url(#s)"/>${stars(36, 260)}`;
    const hills = '<path d="M0 560 L80 450 L150 540 L235 420 L320 535 L400 470 V820 H0Z" fill="#6d2f6b"/><path d="M0 640 L95 520 L190 650 L285 545 L400 660 V820 H0Z" fill="#3d1d55"/><path d="M0 720 C90 670 170 750 260 700 S370 700 400 730 V820 H0Z" fill="#1a0f33"/>';
    return layer(sky) + bit('wl-rays', '') + bit('wl-rays wl-rays2', '') + bit('wl-glow', '') +
      layer('<circle cx="200" cy="470" r="86" fill="#ffd98a"/>') + twinkles(18, 30) +
      meteors([[4, 6, 6, 0.4], [38, 14, 9, 3], [10, 28, 11, 6.5]]) + layer(hills);
  }

  function auroraLive() {
    const curtain = (color, base, amp, len, phase) => {
      let bars = '';
      for (let i = 0; i < 58; i += 1) {
        const x = i * 7 - 4;
        const y = base + Math.sin(i / 7 + phase) * amp + Math.sin(i / 2.7 + phase * 2) * amp * 0.24;
        const h = len * (0.55 + rnd(i, phase) * 0.6);
        bars += `<rect x="${x}" y="${(y - h).toFixed(0)}" width="11" height="${h.toFixed(0)}" rx="5" fill="url(#c)" opacity="${(0.25 + rnd(i, phase + 3) * 0.6).toFixed(2)}"/>`;
      }
      return `<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="0.82" stop-color="${color}" stop-opacity="0.95"/><stop offset="1" stop-color="#eafff6" stop-opacity="0.25"/></linearGradient></defs>${bars}`;
    };
    const sky = `<defs>${grad('s', [[0, '#040a1c'], [0.7, '#0c2340'], [1, '#12374a']])}</defs><rect width="400" height="820" fill="url(#s)"/>${stars(110, 600)}`;
    const trees = Array.from({ length: 22 }, (_, i) => { const x = i * 20 - 8; const h = 70 + ((i * 37) % 80); return `<path d="M${x} 820 L${x} ${770 - h / 3} L${x + 14} ${720 - h} L${x + 28} ${770 - h / 3} L${x + 28} 820Z" fill="#030711"/>`; }).join('');
    return layer(sky) + twinkles(16, 50) +
      layer(curtain('#8d6bff', 300, 55, 250, 1), 'wl-aur wl-a1', '', true) +
      layer(curtain('#35e6a0', 400, 80, 280, 3), 'wl-aur wl-a2', '', true) +
      layer(curtain('#3fd2ff', 500, 50, 190, 5), 'wl-aur wl-a3', '', true) +
      meteors([[8, 5, 10, 2], [45, 12, 13, 7]]) + layer(trees);
  }

  function cityLive() {
    const sky = `<defs>${grad('s', [[0, '#0b1030'], [0.6, '#3b1d63'], [1, '#c2456f']])}</defs><rect width="400" height="820" fill="url(#s)"/>${stars(70, 420)}<circle cx="300" cy="190" r="42" fill="#ffe9c4" opacity="0.92"/>`;
    let out = layer(sky) + bit('wl-halo', '') + twinkles(20, 40) + meteors([[2, 8, 7, 1], [30, 3, 10, 4.5], [18, 22, 12, 8]]);
    [[520, '#251b4d', 37, 0.45], [610, '#161236', 53, 0.85]].forEach(([top, color, seed, lit], n) => {
      let walls = '';
      const groups = ['', '', '', ''];
      let x = -10;
      for (let i = 0; x < 400; i += 1) {
        const w = 34 + ((i * seed) % 38);
        const y = top + ((i * seed * 7) % 110) - 40;
        walls += `<rect x="${x}" y="${y}" width="${w}" height="${820 - y}" fill="${color}"/>`;
        for (let r = 0; r < 9; r += 1) {
          for (let c = 0; c * 11 + 14 < w; c += 1) {
            if ((r * 5 + c * 3 + i * 7 + n) % 4 === 0) {
              const g = Math.floor(rnd(r * 31 + c * 7 + i, n) * 4);
              groups[g] += `<rect x="${x + 7 + c * 11}" y="${y + 12 + r * 17}" width="5" height="8" fill="${g === 3 ? '#9fe8ff' : '#ffd36b'}" opacity="${lit}"/>`;
            }
          }
        }
        x += w + 3;
      }
      out += layer(walls) + groups.map((g, k) => layer(g, `wl-blink wl-b${k}`, `animation-delay:-${(k * 1.3 + n).toFixed(1)}s`)).join('');
    });
    return out;
  }

  function discsLive() {
    const vinyl = (c) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><circle r="99" fill="#0b0c14"/><circle r="86" fill="none" stroke="${c}" stroke-width="22" opacity="0.6"/>${[94, 88, 80, 72, 64, 56, 48].map((r) => `<circle r="${r}" fill="none" stroke="#fff" stroke-width="0.7" opacity="0.2"/>`).join('')}<path d="M-70 -45 A83 83 0 0 1 -20 -81 M70 45 A83 83 0 0 1 20 81" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity="0.3"/><circle r="30" fill="${c}"/><path d="M-22 -8 A24 24 0 0 1 8 -22" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.85"/><circle r="6" fill="#0b0c14"/></svg>`;
    const discs = [[350, 150, 130, '#ff5a4f'], [20, 420, 150, '#4f8cff'], [380, 660, 140, '#ffc233'], [60, 800, 100, '#2fd27a']].map(([x, y, r, c], i) =>
      `<i class="wl-disc" style="left:${x / 4}%;top:${(y / 8.2).toFixed(1)}%;width:${r / 2}%;--c:${c};--d:-${i * 0.13}s"><i class="wl-ring"></i><i class="wl-ring wl-ring2"></i><i class="wl-beat"><i class="wl-spin" style="background-image:url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(vinyl(c)).replace(/'/g, '%27')}');animation-duration:${4 + i}s"></i></i></i>`).join('');
    return layer(`<defs>${grad('s', [[0, '#0d0f18'], [1, '#161a2b']])}</defs><rect width="400" height="820" fill="url(#s)"/>`) + discs;
  }
  // barras de sonido y notas: van pegadas a la pantalla, no al dibujo
  function discsFront() {
    const colors = ['#ff5a4f', '#ffc233', '#2fd27a', '#4f8cff', '#9d7bff'];
    const bars = Array.from({ length: 28 }, (_, i) => bit('', `background:${colors[i % 5]};animation-duration:${(0.42 + rnd(i, 1) * 0.5).toFixed(2)}s;animation-delay:-${rnd(i, 2).toFixed(2)}s;height:${(35 + rnd(i, 3) * 65).toFixed(0)}%`)).join('');
    const notes = Array.from({ length: 7 }, (_, i) => bit('wl-note', `left:${8 + i * 13}%;color:${colors[i % 5]};animation-duration:${6 + rnd(i, 4) * 5}s;animation-delay:-${(rnd(i, 5) * 9).toFixed(1)}s;font-size:${20 + rnd(i, 6) * 18}px`, i % 2 ? '♫' : '♪')).join('');
    return `${notes}<div class="wl-eq">${bars}</div>`;
  }

  const LIVE = { atardecer: sunsetLive, aurora: auroraLive, ciudad: cityLive, discos: discsLive };
  const LIVE_CSS = `
#wall{overflow:hidden}
#wall i{display:block;font-style:normal}
#wall .wl-stage{position:absolute;left:50%;top:50%;width:max(100vw,48.79vh);aspect-ratio:400/820;transform:translate(-50%,-50%)}
#wall .wl{position:absolute;inset:0;background-size:100% 100%}
#wall .wl-tw{position:absolute;width:3px;height:3px;border-radius:50%;background:#fff;box-shadow:0 0 8px 2px rgba(255,255,255,.7);animation:wl-tw 2s ease-in-out infinite}
@keyframes wl-tw{0%,100%{opacity:.1;transform:scale(.6)}50%{opacity:1;transform:scale(1.25)}}
#wall .wl-meteor{position:absolute;width:30%;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,rgba(190,220,255,.5) 60%,#fff);filter:drop-shadow(0 0 4px #cfe6ff);opacity:0;animation:wl-meteor 8s linear infinite}
@keyframes wl-meteor{0%{opacity:0;transform:rotate(27deg) translateX(0)}2%{opacity:1}13%{opacity:1}17%,100%{opacity:0;transform:rotate(27deg) translateX(260%)}}
#wall .wl-rays{position:absolute;left:50%;top:57.3%;width:240%;aspect-ratio:1;border-radius:50%;background:repeating-conic-gradient(rgba(255,230,160,.75) 0 3deg,transparent 7deg 18deg);-webkit-mask:radial-gradient(closest-side,#000 18%,transparent 78%);mask:radial-gradient(closest-side,#000 18%,transparent 78%);animation:wl-turn 70s linear infinite}
#wall .wl-rays2{background:repeating-conic-gradient(rgba(255,190,130,.55) 0 2deg,transparent 5deg 27deg);animation:wl-turn-back 46s linear infinite}
@keyframes wl-turn{from{transform:translate(-50%,-50%) rotate(0)}to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes wl-turn-back{from{transform:translate(-50%,-50%) rotate(360deg)}to{transform:translate(-50%,-50%) rotate(0)}}
#wall .wl-glow,#wall .wl-halo{position:absolute;left:50%;top:57.3%;width:90%;aspect-ratio:1;border-radius:50%;background:radial-gradient(closest-side,rgba(255,226,150,.85),transparent);animation:wl-pulse 4.5s ease-in-out infinite}
#wall .wl-halo{left:75%;top:23.2%;width:52%;background:radial-gradient(closest-side,rgba(255,240,205,.6),transparent)}
@keyframes wl-pulse{0%,100%{opacity:.55;transform:translate(-50%,-50%) scale(.9)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.12)}}
#wall .wl-aur{inset:0 -30%;filter:blur(3px);transform-origin:50% 60%}
#wall .wl-a1{animation:wl-a1 11s ease-in-out infinite alternate}
#wall .wl-a2{animation:wl-a2 8s ease-in-out infinite alternate}
#wall .wl-a3{animation:wl-a3 13s ease-in-out infinite alternate}
@keyframes wl-a1{0%{transform:perspective(600px) rotateY(-18deg) translateX(-9%) skewX(-9deg) scaleY(.92);opacity:.6}100%{transform:perspective(600px) rotateY(16deg) translateX(8%) skewX(8deg) scaleY(1.12);opacity:1}}
@keyframes wl-a2{0%{transform:perspective(600px) rotateY(20deg) translateX(10%) skewX(10deg) scaleY(1.1);opacity:1}50%{opacity:.55}100%{transform:perspective(600px) rotateY(-20deg) translateX(-10%) skewX(-10deg) scaleY(.9);opacity:.95}}
@keyframes wl-a3{0%{transform:perspective(500px) rotateX(14deg) translateX(-12%) skewX(6deg);opacity:.35}100%{transform:perspective(500px) rotateX(-8deg) translateX(12%) skewX(-12deg);opacity:.95}}
#wall .wl-blink{animation:wl-blink 4s steps(1,end) infinite}
#wall .wl-b1{animation-duration:5.3s}#wall .wl-b2{animation-duration:2.9s}#wall .wl-b3{animation-duration:1.7s}
@keyframes wl-blink{0%,100%{opacity:1}55%{opacity:.08}72%{opacity:1}84%{opacity:.3}90%{opacity:1}}
#wall .wl-disc{position:absolute;aspect-ratio:1;transform:translate(-50%,-50%)}
#wall .wl-beat,#wall .wl-spin,#wall .wl-ring{position:absolute;inset:0;border-radius:50%}
#wall .wl-beat{animation:wl-beat .52s ease-out infinite;animation-delay:var(--d);box-shadow:0 0 30px -4px var(--c)}
#wall .wl-spin{background-size:100% 100%;animation:wl-spin 5s linear infinite}
#wall .wl-ring{border:3px solid var(--c);animation:wl-ring 2.08s ease-out infinite;animation-delay:var(--d);opacity:0}
#wall .wl-ring2{animation-delay:calc(var(--d) - 1.04s)}
@keyframes wl-beat{0%{transform:scale(1.07)}60%,100%{transform:scale(1)}}
@keyframes wl-spin{to{transform:rotate(360deg)}}
@keyframes wl-ring{0%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(1.55)}}
#wall .wl-eq{position:absolute;left:0;right:0;bottom:0;height:24%;display:flex;align-items:flex-end;gap:3px;padding:0 3px}
#wall .wl-eq i{flex:1;border-radius:4px 4px 0 0;transform-origin:bottom;animation:wl-eq .6s ease-in-out infinite alternate}
@keyframes wl-eq{from{transform:scaleY(.14)}to{transform:scaleY(1)}}
#wall .wl-note{position:absolute;bottom:12%;opacity:0;animation:wl-note 8s linear infinite;text-shadow:0 0 10px currentColor}
@keyframes wl-note{0%{opacity:0;transform:translate(0,0) rotate(-12deg)}15%{opacity:1}50%{transform:translate(18px,-32vh) rotate(14deg)}85%{opacity:.7}100%{opacity:0;transform:translate(-8px,-66vh) rotate(-10deg)}}
@media (prefers-reduced-motion:reduce){#wall *{animation:none!important}}
`;
  function liveStyle() {
    if (document.getElementById('wall-live-css')) return;
    const st = document.createElement('style');
    st.id = 'wall-live-css'; st.textContent = LIVE_CSS;
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- guardado
  function cfg() {
    let c = {};
    try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* se empieza de cero */ }
    return { kind: c.kind || 'none', id: c.id || '', dim: DIMS[c.dim] ? c.dim : 'medio' };
  }
  const save = (patch) => { localStorage.setItem(KEY, JSON.stringify(Object.assign(cfg(), patch))); apply(); };

  function db() {
    return new Promise((ok, no) => {
      const r = indexedDB.open(KEY, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('img');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  }
  async function idb(mode, fn) {
    const d = await db();
    try {
      return await new Promise((ok, no) => {
        const tx = d.transaction('img', mode);
        const req = fn(tx.objectStore('img'));
        tx.oncomplete = () => ok(req.result);
        tx.onerror = () => no(tx.error);
        tx.onabort = () => no(tx.error);
      });
    } finally { d.close(); }
  }
  let photoUrl = null;
  async function photo() {
    if (photoUrl) return photoUrl;
    const blob = await idb('readonly', (s) => s.get('foto'));
    if (blob) photoUrl = URL.createObjectURL(blob);
    return photoUrl;
  }

  // reduce la foto a un tamaño de pantalla para que no pese
  async function setPhoto(file) {
    const src = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no es una imagen')); i.src = src; });
      const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.84));
      if (!blob) throw new Error('no se pudo convertir');
      await idb('readwrite', (s) => s.put(blob, 'foto'));
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = null;
      save({ kind: 'foto', id: '' });
    } finally { URL.revokeObjectURL(src); }
  }

  // ---------------------------------------------------------------- aplicar
  async function apply() {
    const c = cfg();
    let el = document.getElementById('wall');
    let image = '';
    const live = c.kind === 'preset' ? LIVE[c.id] : null;
    if (live) image = c.id;
    if (c.kind === 'foto') { try { const u = await photo(); if (u) image = `url("${u}")`; } catch (e) { /* sin foto: se queda el fondo normal */ } }
    if (!image) {
      if (el) el.remove();
      delete document.documentElement.dataset.wall;
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'wall'; el.setAttribute('aria-hidden', 'true');
      document.body.prepend(el);
    }
    const stamp = `${c.kind}:${c.id}:${image.length}`;
    if (el.dataset.img !== stamp) {
      if (live) {
        liveStyle();
        el.style.backgroundImage = '';
        el.innerHTML = `<div class="wl-stage">${live()}</div>${c.id === 'discos' ? discsFront() : ''}`;
      } else {
        el.innerHTML = '';
        el.style.backgroundImage = image;
      }
      el.dataset.img = stamp;
    }
    // los fondos animados se oscurecen menos para que se note el movimiento
    el.style.setProperty('--dim', String(live ? DIMS[c.dim] * 0.62 : DIMS[c.dim]));
    document.documentElement.dataset.wall = c.kind;
  }

  // ---------------------------------------------------------------- selector
  function picker() {
    const box = document.createElement('div');
    box.className = 'wall-picker';
    const tile = (label, active, onClick, style) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = `wall-tile${active ? ' active' : ''}`;
      b.setAttribute('aria-pressed', String(active));
      if (style) b.style.backgroundImage = style;
      const t = document.createElement('span'); t.textContent = label; b.appendChild(t);
      b.addEventListener('click', onClick);
      return b;
    };
    async function paint() {
      const c = cfg();
      let mine = null;
      try { mine = await photo(); } catch (e) { /* sin almacenamiento */ }
      box.textContent = '';
      const row = document.createElement('div'); row.className = 'wall-row';
      row.appendChild(tile('Ninguno', c.kind === 'none', () => { save({ kind: 'none', id: '' }); paint(); }));
      if (mine) row.appendChild(tile('Tu foto', c.kind === 'foto', () => { save({ kind: 'foto', id: '' }); paint(); }, `url("${mine}")`));
      PRESETS.forEach((p) => row.appendChild(tile(p.label, c.kind === 'preset' && c.id === p.key, () => { save({ kind: 'preset', id: p.key }); paint(); }, urlOf(p))));
      box.appendChild(row);

      const input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*'; input.hidden = true;
      const add = document.createElement('button');
      add.type = 'button'; add.className = 'wall-add';
      add.textContent = mine ? '🖼️ Cambiar mi foto' : '🖼️ Elegir una foto mía';
      const msg = document.createElement('p'); msg.className = 'wall-note';
      msg.textContent = 'Tu foto se guarda solo en este teléfono.';
      add.addEventListener('click', () => input.click());
      input.addEventListener('change', async () => {
        const f = input.files && input.files[0];
        if (!f) return;
        add.disabled = true; add.textContent = 'Preparando…';
        try { await setPhoto(f); await paint(); } catch (e) { add.disabled = false; add.textContent = '🖼️ Elegir otra foto'; msg.textContent = 'No pude usar esa imagen. Prueba con una foto JPG o PNG.'; }
      });
      box.appendChild(add); box.appendChild(input);

      if (c.kind !== 'none') {
        const dim = document.createElement('div'); dim.className = 'wall-dim';
        const lbl = document.createElement('span'); lbl.textContent = 'Oscurecer';
        dim.appendChild(lbl);
        Object.keys(DIMS).forEach((k) => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = c.dim === k ? 'active' : ''; b.textContent = k[0].toUpperCase() + k.slice(1);
          b.addEventListener('click', () => { save({ dim: k }); paint(); });
          dim.appendChild(b);
        });
        box.appendChild(dim);
      }
      box.appendChild(msg);
    }
    paint();
    return box;
  }

  if (document.body) apply(); else document.addEventListener('DOMContentLoaded', apply);
  return { apply, picker, setPhoto, cfg, PRESETS };
})();
