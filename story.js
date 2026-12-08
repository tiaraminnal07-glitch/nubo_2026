/* Nubo home story
   1. A spoon of rice bowl floats in. Bits of food dodge the cursor and glow when you touch them.
   2. Scroll: the spoon swings down and pours the bowl out into a swirl of ingredients.
   3. Hover any ingredient and it glows. Click to "pick" it. Scroll on and everything drops into the bowl.
   4. A big "Make your own bowl on Zomato" button finishes the page.
   All scroll motion is a pure function of scroll progress, so scrolling back reverses it. */
(() => {
  const D = window.NUBO_DATA;
  const sec = document.getElementById('story');
  if (!sec || !D) return;

  const $ = id => document.getElementById(id);
  const sticky = $('storySticky'), spoonEl = $('spoon'), swirlEl = $('swirl'), plate = $('sPlate'), cta = $('sCta');
  const p0 = sec.querySelector('.phase--0'), p1 = sec.querySelector('.phase--1'), p2 = sec.querySelector('.phase--2');
  const label = $('storyLabel'), num = $('storyNum'), dots = [...$('storyDots').children];
  const tag = $('tag'), tray = $('tray'), trayItems = $('trayItems'), legend = $('legend'), glowDot = $('glowDot');
  const fx = $('fx'), fxc = fx.getContext('2d');
  const bBack = $('bBowl'), bFront = $('bBowlFront'), mound = $('bMound');

  const NAV = 65;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const PINK = [252, 145, 165], SAND = [252, 241, 230];
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;

  /* ---------- ingredient info ---------- */
  const ING = {
    rice:     { name: 'Brown rice',      cat: 'Grain',      g: '#FFB45A' },
    beans:    { name: 'Black beans',     cat: 'Protein',    g: '#B26BFF' },
    chicken:  { name: 'Chicken',         cat: 'Protein',    g: '#FF8A3D' },
    cheese:   { name: 'Cheese',          cat: 'Toppings',   g: '#FFD21F' },
    cream:    { name: 'Sour cream',      cat: 'Sauces',     g: '#FF9DB8' },
    pico:     { name: 'Pico de gallo',   cat: 'Condiments', g: '#FF4D3D' },
    avocado:  { name: 'Avocado',         cat: 'Condiments', g: '#7FD62F' },
    tortilla: { name: 'Tortilla strips', cat: 'Toppings',   g: '#FFA620' }
  };
  const POUR = ['cream', 'chicken', 'pico', 'beans', 'avocado', 'cheese', 'tortilla', 'rice'];   // order they pour out of the spoon

  /* ---------- build the spoon scene ---------- */
  const M = D.spoon.main, SZ = [1588, 324], AT = D.spoon.atlas;
  const dust = document.createElement('i');
  const main = new Image(); main.src = 'spoon-full.png'; main.alt = ''; main.draggable = false; main.className = 'spoon__main';
  spoonEl.append(main);
  const sprites = [].map(s => {
    const el = document.createElement('div');
    el.className = 'sp';
    el.style.backgroundImage = 'url(spoon-sprites.png)';
    spoonEl.appendChild(el);
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    // direction away from the bowl, used when the spoon tips
    const bx = 330, by = 470, dx = cx - bx, dy = cy - by, dl = Math.hypot(dx, dy) || 1;
    return { el, s, cx, cy, ox: 0, oy: 0, vx: 0, vy: 0, r: 0, vr: 0, hot: false,
             ph: Math.random() * 6.28, sp: .6 + Math.random() * .9, amp: 2 + Math.random() * 4,
             sx: dx / dl, sy: dy / dl - .5, spin: (Math.random() - .5) * 420 };
  });
  const atlas = new Image(); atlas.src = 'spoon-sprites.png';

  /* ---------- build the swirl ---------- */
  const SW0 = D.swirl.size[0], SH0 = D.swirl.size[1];
  const ly = {};
  const haloLayer = document.createElement('div'); haloLayer.className = 'halos'; swirlEl.appendChild(haloLayer);
  POUR.forEach((id, j) => {
    const L = D.swirl.layers[id];
    const img = new Image(); img.src = `swirl-${id}.png`; img.alt = ''; img.draggable = false;
    img.className = 'ly'; img.style.setProperty('--g', ING[id].g);
    const halo = document.createElement('div'); halo.className = 'halo'; halo.style.setProperty('--g', ING[id].g);
    haloLayer.appendChild(halo);
    swirlEl.appendChild(img);
    ly[id] = { id, j, L, img, halo, cx: L.x + L.w / 2, cy: L.y + L.h / 2, dim: 0, hot: 0, picked: false, pop: 0,
               depth: .5 + (j % 4) * .35, ph: j * 1.7 };
  });
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'hit'); svg.setAttribute('viewBox', `0 0 ${SW0} ${SH0}`);
  POUR.slice().reverse().forEach(id => {
    const g = document.createElementNS(NS, 'g');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', D.swirl.paths[id]); path.dataset.id = id;
    g.appendChild(path); svg.appendChild(g); ly[id].g = g;
    path.addEventListener('pointerenter', () => setHot(id));
    path.addEventListener('pointerleave', () => setHot(null));
    path.addEventListener('click', e => togglePick(id, e.clientX, e.clientY));
  });
  swirlEl.appendChild(svg);

  /* legend chips (also the keyboard route to the same glow) */
  Object.keys(ING).forEach(id => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.dataset.id = id; b.style.setProperty('--g', ING[id].g);
    b.innerHTML = `<i></i>${ING[id].name}`;
    b.addEventListener('pointerenter', () => setHot(id)); b.addEventListener('pointerleave', () => setHot(null));
    b.addEventListener('focus', () => setHot(id)); b.addEventListener('blur', () => setHot(null));
    b.addEventListener('click', () => { const r = b.getBoundingClientRect(); togglePick(id, r.left + r.width / 2, r.top); });
    li.appendChild(b); legend.appendChild(li); ly[id].chip = b;
  });

  /* ---------- state ---------- */
  let SW = 0, SH = 0, u = 1, k = 1, mobile = false;
  const PIV = [300, 185], LIP = [14, 195], TILT = 72;
  let dX = 0, dY = 0;
  let spL = 0, spT = 0, fw = 0, fh = 0, piv = [0, 0], swL = 0, swT = 0, cw = 0, ch = 0, bowlIn = [0, 0];
  let px = -999, py = -999, mx = 0, my = 0, inside = false, gx = 0, gy = 0;
  let hot = null;
  const picks = new Set();
  let T = 0, A = 0, B = 0;
  const OVER = 26;
  const mag = { x: 0, y: 0, cx: 0, cy: 0 };

  function layout() {
    SW = sticky.clientWidth; SH = sticky.clientHeight; mobile = SW < 760;
    u = (mobile ? SW * .98 : Math.min(SW * .56, SH * 1.05 * 1588 / 324 * .5)) / SZ[0];
    fw = SZ[0] * u; fh = SZ[1] * u;
    piv = [PIV[0] * u, PIV[1] * u];
    Object.assign(main.style, { left: 0, top: 0, width: fw + 'px', height: fh + 'px' });
    // swirl + bowl are laid out as one group, clear of the headline text
    const hl = sec.querySelector('.story__headline');
    const textRight = mobile ? 0 : hl.offsetLeft + hl.offsetWidth;          // right edge of the headline text
    const availW = mobile ? SW * .96 : SW - textRight - 36;
    ch = mobile ? SH * .5 : (SH - 80) / 1.3; cw = ch * SW0 / SH0;
    let bw = Math.min(cw * 1.4, availW);
    cw = Math.min(cw, bw * .98); ch = cw * SH0 / SW0; k = ch / SH0;
    const bh = bw * 577 / 961, group = ch + bh * .5;
    swT = Math.max(mobile ? 150 : 34, (SH - group) / 2 + (mobile ? 0 : 10));
    let bcx = mobile ? SW / 2 : Math.max(Math.min(SW - 16 - bw / 2, SW - Math.max(24, SW * .06) - bw / 2), textRight + 18 + bw / 2);
    swL = bcx - cw / 2;
    const bTop = swT + ch - bh * .5;
    [bBack, bFront].forEach(el => Object.assign(el.style, { left: bcx - bw / 2 + 'px', top: bTop + 'px', width: bw + 'px', height: bh + 'px' }));
    bowlIn = [bcx - swL, bTop + bh * .38 - swT];
    // spoon: rests at the right, then tips so its lip sits above the swirl
    const restX = mobile ? SW * .5 : SW * .62, restY = mobile ? SH * .8 : SH * .52;
    spL = restX - piv[0]; spT = restY - piv[1];
    const lipDx = Math.sin(TILT * Math.PI / 180) * 0 + (LIP[0] - PIV[0]) * Math.cos(TILT * Math.PI / 180) * u;   // lip x offset from pivot after tipping
    dX = (swL + cw / 2 - lipDx) - restX;
    const lipDy = -(LIP[0] - PIV[0]) * Math.sin(TILT * Math.PI / 180) * -1 * u;                                   // lip y offset below pivot after tipping
    dY = (swT + ch * .4 - Math.abs((PIV[0] - LIP[0]) * Math.sin(TILT * Math.PI / 180)) * u) - restY;
    Object.assign(spoonEl.style, { width: fw + 'px', height: fh + 'px', left: spL + 'px', top: spT + 'px', transformOrigin: `${piv[0]}px ${piv[1]}px` });
    Object.assign(swirlEl.style, { width: cw + 'px', height: ch + 'px', left: swL + 'px', top: swT + 'px' });
    POUR.forEach(id => {
      const o = ly[id];
      Object.assign(o.img.style, { width: o.L.w * k + 'px', height: o.L.h * k + 'px' });
      const hs = Math.max(o.L.w, o.L.h) * k * 1.15;
      Object.assign(o.halo.style, { width: hs + 'px', height: hs + 'px' });
    });
    fx.width = SW * devicePixelRatio; fx.height = SH * devicePixelRatio;
    fxc.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }

  /* ---------- hover / pick ---------- */
  function setHot(id) {
    hot = id;
    Object.keys(ING).forEach(n => ly[n].chip && ly[n].chip.classList.toggle('on', n === id));
    if (!id) tag.style.opacity = 0;
    else {
      tag.firstElementChild.textContent = ING[id].name; tag.lastElementChild.textContent = ING[id].cat;
      tag.style.opacity = 1;
    }
  }
  function togglePick(id, cx, cy) {
    const o = ly[id];
    if (picks.has(id)) picks.delete(id); else { picks.add(id); burst(cx, cy, 16, ING[id].g); }
    o.picked = picks.has(id); o.pop = 1;
    o.chip && o.chip.classList.toggle('picked', o.picked);
    o.img.classList.toggle('picked', o.picked);
    trayItems.replaceChildren(...[...picks].map(n => { const s = document.createElement('span'); s.className = 'chip'; s.textContent = ING[n].name; return s; }));
    tray.classList.toggle('show', picks.size > 0);
  }

  /* ---------- confetti made from the real food bits ---------- */
  const parts = [];
  function burst(cx, cy, n, colour) {
    const r = sticky.getBoundingClientRect(); cx -= r.left; cy -= r.top;
    for (let i = 0; i < n; i++) {
      const s = D.spoon.sprites[(Math.random() * D.spoon.sprites.length) | 0], a = Math.random() * 6.283, v = 3 + Math.random() * 7;
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, s, life: 1, sc: .35 + Math.random() * .4 });
    }
    parts.push({ ring: true, x: cx, y: cy, life: 1, colour: colour || '#FC91A5' });
  }
  function drawFx() {
    if (!parts.length && !fx.dataset.dirty) return;
    fxc.clearRect(0, 0, SW, SH);
    fx.dataset.dirty = parts.length ? '1' : '';
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.life -= q.ring ? .05 : .014;
      if (q.life <= 0) { parts.splice(i, 1); continue; }
      if (q.ring) {
        fxc.globalAlpha = q.life * .8; fxc.strokeStyle = q.colour; fxc.lineWidth = 4 * q.life;
        fxc.beginPath(); fxc.arc(q.x, q.y, (1 - q.life) * 90, 0, 6.283); fxc.stroke(); continue;
      }
      q.vy += .35; q.x += q.vx; q.y += q.vy; q.vx *= .985; q.r += q.vr;
      fxc.save(); fxc.globalAlpha = clamp(q.life * 1.6); fxc.translate(q.x, q.y); fxc.rotate(q.r); fxc.scale(q.sc, q.sc);
      fxc.drawImage(atlas, q.s.ax, q.s.ay, q.s.w, q.s.h, -q.s.w / 2, -q.s.h / 2, q.s.w, q.s.h);
      fxc.restore();
    }
    fxc.globalAlpha = 1;
  }

  /* ---------- pointer ---------- */
  sticky.addEventListener('pointermove', e => {
    const r = sticky.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top; inside = true;
    mx = px / SW - .5; my = py / SH - .5;
    tag.style.transform = `translate(${px + 16}px, ${py + 18}px)`;
    if (cta.style.pointerEvents === 'auto') {
      const c = cta.getBoundingClientRect();
      const dx = e.clientX - (c.left + c.width / 2), dy = e.clientY - (c.top + c.height / 2), d = Math.hypot(dx, dy);
      mag.x = d < 150 ? dx * .22 : 0; mag.y = d < 150 ? dy * .3 : 0;
    }
  });
  sticky.addEventListener('pointerleave', () => { inside = false; px = py = -999; mag.x = mag.y = 0; setHot(null); });
  sticky.addEventListener('pointerdown', e => {
    const r = sticky.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (T < .12) {   // poke the floating bits in the hero
      sprites.forEach(o => {
        const fxp = (x - spL) / u, fyp = (y - spT) / u, dx = o.cx + o.ox - fxp, dy = o.cy + o.oy - fyp, d = Math.hypot(dx, dy) || 1;
        if (d < 150) { const f = (1 - d / 150) * 16; o.vx += dx / d * f; o.vy += dy / d * f; o.vr += (Math.random() - .5) * 18; }
      });
      if (!e.target.closest('a,button')) burst(e.clientX, e.clientY, 8);
    }
  });
  cta.addEventListener('pointerdown', e => burst(e.clientX, e.clientY, 22, '#FC91A5'));

  /* ---------- render ---------- */
  function render(now) {
    const p = cur;
    T = ease(clamp((p - .05) / .2));           // spoon swings down
    A = clamp((p - .14) / .34);                // swirl pours out
    B = ease(clamp((p - .7) / .2));           // swirl drops into the bowl
    const bgm = ease(clamp((p - .12) / .2));
    sticky.style.setProperty('--sbg', mix(PINK, SAND, bgm));

    /* text phases */
    p0.style.opacity = clamp(1 - T * 2.4); p0.style.transform = `translateY(${-T * 50}px)`; p0.style.pointerEvents = T < .35 ? 'auto' : 'none';
    const in1 = ease(clamp((A - .55) / .45)), out1 = clamp(1 - B * 2.2);
    p1.style.opacity = in1 * out1; p1.style.transform = `translateY(${(1 - in1) * 40 - B * 40}px)`;
    p1.style.pointerEvents = in1 > .6 && B < .3 ? 'auto' : 'none';
    const in2 = ease(clamp((B - .35) / .65));
    p2.style.opacity = in2; p2.style.transform = `translateY(${(1 - in2) * 30}px)`;

    /* spoon: idle sway, then swing down about the handle end */
    const t = now / 1000;
    const E = ease(clamp((A - .3) / .4));                                // spoon leaves once the pour is under way
    const ang = -T * TILT + (reduce ? 0 : Math.sin(t * .9) * 1.1 * (1 - T));
    const sx = (reduce ? 0 : mx * -10 * (1 - T)) + T * dX + E * 300 * u,
          sy = (reduce ? 0 : my * -8 * (1 - T) + Math.sin(t * 1.1) * 4 * (1 - T)) + T * dY - E * 260 * u;
    spoonEl.style.transform = `translate(${sx}px,${sy}px) rotate(${ang}deg)`;
    spoonEl.style.opacity = 1 - E;
    spoonEl.style.visibility = E >= 1 ? 'hidden' : 'visible';
    const th = ang * Math.PI / 180, gX = Math.sin(th), gY = Math.cos(th);

    /* floating bits: bob, dodge the cursor, glow on touch, scatter as the spoon tips */
    const fxp = (px - spL) / u, fyp = (py - spT) / u;
    const sOp = clamp(1 - (T - .5) * 2.2), cursorOn = inside && T < .15 && !reduce;
    let touched = false;
    for (const o of sprites) {
      if (cursorOn) {
        const dx = o.cx + o.ox - fxp, dy = o.cy + o.oy - fyp, d = Math.hypot(dx, dy) || 1, R = 95;
        if (d < R) { const f = (1 - d / R) ** 2 * 1.6; o.vx += dx / d * f; o.vy += dy / d * f; o.vr += dx / d * .5; }
        const on = d < Math.max(o.s.w, o.s.h) / 2 + 12;
        if (on !== o.hot) { o.hot = on; o.el.classList.toggle('hot', on); }
        touched = touched || on;
      } else if (o.hot) { o.hot = false; o.el.classList.remove('hot'); }
      o.vx += -o.ox * .045; o.vy += -o.oy * .045; o.vr += -o.r * .04;
      o.vx *= .88; o.vy *= .88; o.vr *= .9;
      o.ox += o.vx; o.oy += o.vy; o.r += o.vr;
      const bob = reduce ? 0 : Math.sin(t * o.sp + o.ph) * o.amp;
      const f = ease(clamp((T - .22 - (o.ph / 6.28) * .22) / .55));       // each bit slides to the lip, then drops
      const fall = f * f * 360;
      const x = (o.ox + (LIP[0] - o.cx) * f * .85 + gX * fall) * u, y = (o.oy + bob + (LIP[1] - o.cy) * f * .85 + gY * fall) * u;
      o.el.style.transform = `translate(${x}px,${y}px) rotate(${o.r * 6 + f * o.spin * .5}deg)`;
      o.el.style.opacity = sOp;
    }
    dust.style.transform = `translate(${reduce ? 0 : mx * 8}px,${reduce ? 0 : my * 6}px)`;
    dust.style.opacity = sOp;
    sticky.classList.toggle('poking', touched);

    /* swirl: where is the bowl of the spoon right now? pour from there */
    const rad = ang * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    const vx = (LIP[0] - PIV[0]) * u, vy = (LIP[1] - PIV[1]) * u;
    const bowl = [spL + piv[0] + vx * cs - vy * sn - swL + sx, spT + piv[1] + vx * sn + vy * cs - swT + sy];
    if (!reduce && Math.abs(target - cur) > .0006 && T > .3 && E < .6) {   // crumbs drop off the lip while the spoon tips
      for (let i = 0; i < 2; i++) {
        const q = D.spoon.sprites[(Math.random() * D.spoon.sprites.length) | 0];
        parts.push({ x: bowl[0] + swL + (Math.random() - .5) * 26, y: bowl[1] + swT + (Math.random() - .5) * 10, vx: (Math.random() - .5) * 1.6, vy: Math.random() * 1.5,
                     r: Math.random() * 6, vr: (Math.random() - .5) * .25, s: q, life: 1, sc: .22 + Math.random() * .3 });
      }
    }
    const plateIn = bowlIn;
    const live = A > .92 && B < .25;
    swirlEl.classList.toggle('live', live);
    POUR.forEach((id, j) => {
      const o = ly[id], st = j / 7;
      const s = ease(clamp((A - st * .42) / .58));
      const s2 = ease(clamp((B - st * .25) / .75));
      const fxx = o.cx * k, fyy = o.cy * k;
      let dxp = 0, dyp = 0;
      if (!reduce && s > .98) {
        dxp = Math.sin(t * .8 + o.ph) * 4 + mx * o.depth * -16;
        dyp = Math.cos(t * .9 + o.ph) * 6 + my * o.depth * -12;
      }
      let x = lerp(bowl[0], fxx + dxp, s), y = lerp(bowl[1], fyy + dyp, s);
      const ph = j * .9 + s * 5.5, R = cw * .3 * Math.sin(Math.PI * s);
      x += Math.cos(ph) * R; y += Math.sin(ph) * R * .55;
      let rot = (1 - s) * (j % 2 ? 1 : -1) * 320, sc = lerp(.22, 1, s);
      x = lerp(x, plateIn[0], s2); y = lerp(y, plateIn[1], s2); sc *= lerp(1, .35, s2); rot += s2 * (j % 2 ? 40 : -40);
      o.dim += ((hot && hot !== id ? 1 : 0) - o.dim) * .18;
      o.hot += ((hot === id ? 1 : 0) - o.hot) * .22;
      o.pop *= .88;
      sc *= 1 + o.hot * .045 + Math.sin(o.pop * 9) * o.pop * .06;
      const op = clamp(s * 5) * (1 - clamp(s2 * 1.3));
      o.img.style.opacity = op * (1 - o.dim * .55);
      o.img.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${rot}deg) scale(${sc})`;
      o.img.classList.toggle('hot', hot === id && live);
      o.halo.style.opacity = o.hot * .75 * op;
      o.halo.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
      o.g.setAttribute('transform', `translate(${(x - fxx) / k} ${(y - fyy) / k})`);
    });

    /* bowl under the swirl: rises in, fills up as the ingredients drop, then hands over to the bowl photo */
    const bIn = ease(clamp((A - .45) / .4)), bo = bIn * (1 - ease(clamp((B - .45) / .3)));
    const bt = `translateY(${(1 - bIn) * 36}px)`;
    bBack.style.opacity = bFront.style.opacity = bo; bBack.style.transform = bFront.style.transform = bt;
    const fill = ease(clamp((B - .22) / .45));
    mound.style.opacity = fill; mound.style.transform = `scale(${lerp(.55, 1, fill)})`;

    /* bowl photo + CTA */
    const P = ease(clamp((B - .5) / .5));
    plate.style.opacity = ease(clamp((B - .62) / .33));
    plate.style.transform = `translate(-50%, ${(1 - P) * 14}vh) scale(${lerp(.82, 1, P)})`;
    const c = ease(clamp((B - .75) / .25));
    cta.style.opacity = c; cta.style.pointerEvents = c > .6 ? 'auto' : 'none';
    mag.cx += (mag.x - mag.cx) * .2; mag.cy += (mag.y - mag.cy) * .2;
    cta.style.transform = `translate(calc(-50% + ${mag.cx}px), ${(1 - c) * 20 + mag.cy}px)`;
    sticky.classList.toggle('cta-on', c > .6);

    /* cursor spotlight */
    gx += (px - gx) * .15; gy += (py - gy) * .15;
    glowDot.style.transform = `translate(${gx}px,${gy}px)`;
    glowDot.style.opacity = inside && !reduce ? 1 : 0;

    /* labels */
    const s = p < .24 ? 0 : p < .74 ? 1 : 2;
    label.textContent = ['The Bowl', 'The Ingredients', 'The Table'][s];
    num.textContent = '0' + (s + 1);
    dots.forEach((d, i) => d.classList.toggle('on', i === s));
    tray.classList.toggle('lift', c > .1);
    drawFx();
  }

  /* ---------- scroll + loop ---------- */
  let target = 0, cur = 0, raf = 0, visible = true;
  function readTarget() {
    const r = sec.getBoundingClientRect();
    target = clamp((NAV - r.top) / (sec.offsetHeight - sticky.offsetHeight));
  }
  function frame(now) {
    cur = reduce ? target : cur + (target - cur) * .12;
    if (Math.abs(target - cur) < .0004) cur = target;
    render(now);
    raf = visible ? requestAnimationFrame(frame) : 0;
  }
  function kick() { readTarget(); if (!raf && visible) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: '200px' }).observe(sec);
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { layout(); kick(); });
  layout(); readTarget(); cur = target; kick();
  window.__story = { set(p) { target = cur = p; render(performance.now()); } };
})();
