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
    if (c.kind === 'preset') { const p = PRESETS.find((x) => x.key === c.id); if (p) image = urlOf(p); }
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
    if (el.dataset.img !== `${c.kind}:${c.id}:${image.length}`) { el.style.backgroundImage = image; el.dataset.img = `${c.kind}:${c.id}:${image.length}`; }
    el.style.setProperty('--dim', String(DIMS[c.dim]));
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
