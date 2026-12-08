document.documentElement.classList.add('js');

/* ---- mobile menu ---- */
const toggle = document.querySelector('.nav__toggle');
const menu = document.getElementById('menu');
toggle.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
menu.addEventListener('click', e => {
  if (e.target.closest('a')) { menu.classList.remove('open'); toggle.setAttribute('aria-expanded', false); }
});

/* ---- reveal on scroll ---- */
const io = 'IntersectionObserver' in window
  ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 })
  : null;
document.querySelectorAll('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('in'));

/* ---- gentle float on the ingredient image ---- */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bowlImg = document.querySelector('.bowl__img');
if (bowlImg && !reduce) {
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const r = bowlImg.getBoundingClientRect();
      const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight));
      bowlImg.style.transform = `translateY(${p * -18}px) rotate(${p * 2}deg)`;
      ticking = false;
    });
  }, { passive: true });
}

/* ---- contact form (opens the visitor's email app) ---- */
// Messages open the visitor's email app. Put the café's real address here.
const CAFE_EMAIL = 'hello@example.com';
const form = document.getElementById('form');
const status = document.getElementById('status');
form.addEventListener('submit', e => {
  e.preventDefault();
  let ok = true;
  form.querySelectorAll('[required]').forEach(f => {
    const bad = !f.value.trim();
    f.setAttribute('aria-invalid', bad);
    if (bad) ok = false;
  });
  if (!ok) { status.textContent = 'Please fill in every field.'; return; }
  const d = new FormData(form);
  const body = `${d.get('message')}\n\nFrom: ${d.get('name')}\nContact: ${d.get('contact')}`;
  location.href = `mailto:${CAFE_EMAIL}?subject=${encodeURIComponent('Message from the Nubo website')}&body=${encodeURIComponent(body)}`;
  status.textContent = 'Thanks! Your email app should open with your message ready to send.';
  form.reset();
});

document.getElementById('year').textContent = new Date().getFullYear();

/* ---- scroll progress bar ---- */
const bar = document.getElementById('progress');
function updateBar() {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
}
addEventListener('scroll', updateBar, { passive: true }); addEventListener('resize', updateBar); updateBar();
