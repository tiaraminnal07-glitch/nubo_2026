/* Nubo bowl builder.
   The bowl starts empty. Whatever you pick fills the whole bowl: one ingredient fills it edge to edge,
   two share it half and half, and so on. Each ingredient is made of real patches cut from the bowl photo,
   laid down in overlapping, rotated layers so it reads as a full bowl of food. All eight shows the finished photo. */
(() => {
  const stage = document.getElementById('buildStage');
  if (!stage) return;
  const chipsEl = document.getElementById('chips'), countEl = document.getElementById('buildCount'), msgEl = document.getElementById('buildMsg');
  const cv = document.getElementById('buildFood'), ctx = cv.getContext('2d'), full = document.getElementById('buildFull');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = cv.width / 673;                        // canvas is 2x the 673 x 642 photo space
  const CX = 334, CY = 300, RX = 279, RY = 267;    // inside of the bowl, in photo space
  const TAU = Math.PI * 2;

  const ING = [
    { id: 'rice',     name: 'Brown rice',      cat: 'Grain' },
    { id: 'beans',    name: 'Black beans',     cat: 'Protein' },
    { id: 'chicken',  name: 'Chicken',         cat: 'Protein' },
    { id: 'avocado',  name: 'Avocado',         cat: 'Condiments' },
    { id: 'pico',     name: 'Pico de gallo',   cat: 'Condiments' },
    { id: 'tortilla', name: 'Tortilla strips', cat: 'Toppings' },
    { id: 'cheese',   name: 'Cheese',          cat: 'Toppings' },
    { id: 'cream',    name: 'Sour cream',      cat: 'Sauces' }
  ];
  const ON = {}, chips = {};

  /* seeded random so every visit lays the food down the same way */
  let seed = 1234567;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* patches: a few round, feathered texture samples per ingredient, laid out on a sunflower spiral */
  const N = 96, PR = 54;                            // patches per ingredient, patch radius in photo space
  ING.forEach((d, i) => {
    d.imgs = [0, 1].map(k => { const im = new Image(); im.onload = draw; im.src = `patch-${d.id}${k}.png`; return im; });
    d.thumb = `build-${d.id}.png`;
    d.patches = [];
    for (let k = 0; k < N; k++) {
      const r = Math.sqrt((k + .5) / N) * 1.06, a = k * 2.399963 + i * 1.3 + (rnd() - .5) * .5;
      const rr = Math.min(1.08, r * (.96 + rnd() * .1));
      d.patches.push({ a: ((a % TAU) + TAU) % TAU, r: rr, rot: rnd() * TAU, sc: .92 + rnd() * .36, pick: rnd() < .72 ? 0 : 1, flip: rnd() < .5 ? -1 : 1 });
    }
    d.patches.sort(() => rnd() - .5);
    d.c = 0; d.w = 0; d.ap = 0; d.tc = 0; d.tw = 0; d.tap = 0;
  });

  [...new Set(ING.map(d => d.cat))].forEach(cat => {
    const row = document.createElement('div'); row.className = 'chips__row';
    row.innerHTML = `<span class="chips__cat">${cat}</span>`;
    ING.filter(d => d.cat === cat).forEach(d => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.id = d.id; b.setAttribute('aria-pressed', 'false');
      b.innerHTML = `<i style="background-image:url(${d.thumb})"></i>${d.name}`;
      b.addEventListener('click', () => { ON[d.id] = !ON[d.id]; sync(); });
      row.appendChild(b); chips[d.id] = b; ON[d.id] = false;
    });
    chipsEl.appendChild(row);
  });

  const wrap = x => { x %= TAU; return x < -Math.PI ? x + TAU : x > Math.PI ? x - TAU : x; };
  const sm = t => t * t * (3 - 2 * t);
  let raf = 0;

  /* give every picked ingredient an equal slice of the bowl */
  function layout() {
    const on = ING.filter(d => ON[d.id]), n = on.length, start = -Math.PI / 2;
    on.forEach((d, i) => {
      const wasOff = d.tap < .02;
      d.tc = start + (i + .5) * TAU / n; d.tw = Math.PI / n; d.tap = 1;
      if (wasOff) { d.c = d.tc; d.w = n === 1 ? Math.PI : Math.min(d.tw, .35); }   // new food spreads out from its spot
    });
    ING.filter(d => !ON[d.id]).forEach(d => { d.tap = 0; });
  }

  function step() {
    let moving = false;
    ING.forEach(d => {
      const k = reduce ? 1 : .16;
      const dc = wrap(d.tc - d.c); d.c += dc * k; d.w += (d.tw - d.w) * k; d.ap += (d.tap - d.ap) * (reduce ? 1 : .13);
      if (Math.abs(dc) > .002 || Math.abs(d.tw - d.w) > .002 || Math.abs(d.tap - d.ap) > .003) moving = true;
      else { d.c = d.tc; d.w = d.tw; d.ap = d.tap; }
    });
    draw();
    raf = moving ? requestAnimationFrame(step) : 0;
  }

  function draw() {
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.clearRect(0, 0, 673, 642);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(CX, CY, RX * 1.02, RY * 1.02, 0, 0, TAU); ctx.clip();
    const M = .3;   // how far a slice softly overlaps its neighbour (radians)
    ING.forEach(d => {
      if (d.ap < .01 || !d.imgs[0].complete) return;
      const e = sm(Math.min(1, d.ap));
      for (const p of d.patches) {
        const dist = Math.abs(wrap(p.a - d.c));
        const al = Math.max(0, Math.min(1, (d.w - dist) / M + 1)) * e;
        if (al <= .01) continue;
        const im = d.imgs[p.pick].complete && d.imgs[p.pick].naturalWidth ? d.imgs[p.pick] : d.imgs[0];
        const x = CX + Math.cos(p.a) * p.r * RX, y = CY + Math.sin(p.a) * p.r * RY - (1 - e) * 26;
        const s = (PR * 2 / im.naturalWidth) * p.sc * (1 + (1 - e) * .12);
        ctx.globalAlpha = al;
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot); ctx.scale(s * p.flip, s);
        ctx.drawImage(im, -im.naturalWidth / 2, -im.naturalHeight / 2);
        ctx.restore();
      }
    });
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function sync() {
    let n = 0;
    ING.forEach(d => { if (ON[d.id]) n++; chips[d.id].setAttribute('aria-pressed', ON[d.id]); });
    layout();
    full.classList.toggle('on', n === ING.length);
    countEl.textContent = `${n} of ${ING.length} added`;
    msgEl.textContent = n === 0 ? 'The bowl is empty. Tap an ingredient to fill it.'
      : n === ING.length ? 'Now that\u2019s a Nubo bowl.'
      : n === 1 ? `A bowl of ${ING.find(d => ON[d.id]).name.toLowerCase()}. Add more to share the bowl.`
      : n < 4 ? 'Nice start. Keep going.' : 'Looking good.';
    if (!raf) raf = requestAnimationFrame(step);
  }

  document.getElementById('buildClear').addEventListener('click', () => { ING.forEach(d => ON[d.id] = false); sync(); });
  document.getElementById('buildRandom').addEventListener('click', () => {
    const pick = ING.slice().sort(() => Math.random() - .5).slice(0, 4 + Math.floor(Math.random() * 3)).map(d => d.id);
    ING.forEach(d => ON[d.id] = false); sync();
    pick.forEach((id, i) => setTimeout(() => { ON[id] = true; sync(); }, reduce ? 0 : 160 + i * 260));
  });
  window.__build = { set(ids) { ING.forEach(d => ON[d.id] = ids.includes(d.id)); sync(); } };
  sync(); draw();
})();
