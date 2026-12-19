/* Christmas garland on the home page (Christmas edition only).
   A rope simulated with Verlet physics: hooked at the left edge of the frame (level with "create"),
   at the edition switch and at the top edge of the frame; a loose end hangs down on the left.
   The ornaments hang from the cord by gravity. Grab it with the mouse or a finger and it swings;
   yank it hard enough and a hook lets go (until the page is reloaded). */
import atlasUrl from './welcome/shared/xmas-garland-atlas.png';

// [x, y, w, h, anchorX, anchorY] in the atlas; bulbs and decorations alternate
const SPRITES = [[0, 0, 63, 140, 43.2, 10.2], [67, 0, 84, 133, 43.2, 1.2], [155, 0, 62, 140, 26.4, 12.6], [221, 0, 83, 173, 41.4, 1.2], [308, 0, 61, 140, 34.8, 12.0], [373, 0, 87, 136, 45.0, 1.2], [464, 0, 62, 140, 25.8, 12.0], [530, 0, 86, 171, 28.8, 1.2], [620, 0, 62, 142, 29.4, 12.0], [686, 0, 55, 171, 28.2, 1.2]];
const ATLAS_SCALE = 0.6;          // atlas pixels per pixel of the original strip

const page = document.getElementById('welcomePage');
const canvas = document.createElement('canvas');
canvas.className = 'welcome-garland';
canvas.setAttribute('aria-hidden', 'true');
// inside the page, under the page content: the garland hangs behind the text, the switch and the card
page.insertBefore(canvas, page.firstChild);
const ctx = canvas.getContext('2d');
const atlas = new Image();
atlas.src = atlasUrl;

const G = 1500;                   // gravity, px/s²
const STEP = 1 / 120;
const ITER = 14;
const SEG = 9;                    // rope segment length, px
let pts = [], hooks = [], items = [], dpr = 1, k = 1, running = false, raf = 0, last = 0, acc = 0;
let drag = null, hoverPt = null, lastPointer = null;

function isMobile(){ return window.matchMedia('(max-width:900px)').matches; }
function inset(){
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--frame-inset'));
  return isMobile() ? 0 : (isNaN(v) ? 30 : v);
}

function anchors(){
  const heading = document.querySelector('.welcome-heading').getBoundingClientRect();
  const sw = document.querySelector('.welcome-edition').getBoundingClientRect();
  const ins = inset();
  const vw = window.innerWidth;
  if(isMobile()){
    return {
      A: { x: 10, y: sw.bottom + 12 },
      B: { x: sw.left + 10, y: sw.top + sw.height * 0.5 },
      C: { x: vw - 2, y: sw.top + 4 },
      tail: 80,
    };
  }
  const right = vw - ins;
  return {
    // top-left corner, at the first bow of the pattern; the loose end hangs straight down from here
    A: { x: ins + 68, y: ins + 56 },
    // a little to the left of the edition switch
    B: { x: sw.left - 34, y: sw.top + sw.height * 0.5 },
    C: { x: sw.right + (right - sw.right) * 0.6, y: ins + 6 },
    tail: 230 * k,
  };
}

function addSpan(from, to, slack, hook){
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  const n = Math.max(2, Math.round(d * slack / SEG));
  for(let i = 1; i <= n; i++){
    const t = i / n;
    // start on a gentle sag so the settle is short
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t + Math.sin(Math.PI * t) * d * 0.18;
    pts.push({ x, y, px: x, py: y, pin: (i === n && hook) ? hook : null });
  }
  return n;
}

function build(){
  const a = anchors();
  pts = [];
  // loose end hanging below hook A (index 0 is the very end)
  const tailN = Math.round(a.tail / SEG);
  for(let i = tailN; i >= 1; i--){
    const x = a.A.x + 3, y = a.A.y + i * SEG;
    pts.push({ x, y, px: x, py: y, pin: null });
  }
  hooks = [
    { x: a.A.x, y: a.A.y, fixed: true },
    { x: a.B.x, y: a.B.y },
    { x: a.C.x, y: a.C.y },
  ];
  pts.push({ x: a.A.x, y: a.A.y, px: a.A.x, py: a.A.y, pin: hooks[0] });
  addSpan(a.A, a.B, 1.012, hooks[1]);
  addSpan(a.B, a.C, 1.008, hooks[2]);
  // a short end after the last hook
  const cIdx = pts.length - 1;
  for(let i = 1; i <= 5; i++){
    const x = a.C.x + 4, y = a.C.y + i * SEG;
    pts.push({ x, y, px: x, py: y, pin: null });
  }
  // an ornament every 4 segments, alternating bulb / decoration
  items = [];
  for(let i = 2, n = 0; i < pts.length - 1; i += 5, n++){
    items.push({ i, s: SPRITES[n % SPRITES.length], ang: 0, vel: 0 });
  }
  for(let s = 0; s < 240; s++) step(STEP);   // settle
  pts.forEach((p)=>{ p.px = p.x; p.py = p.y; });
}

function step(dt){
  for(const p of pts){
    if(p.pin){ p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; continue; }
    const vx = (p.x - p.px) * 0.992, vy = (p.y - p.py) * 0.992;
    p.px = p.x; p.py = p.y;
    p.x += vx; p.y += vy + G * dt * dt;
  }
  for(let it = 0; it < ITER; it++){
    for(let i = 1; i < pts.length; i++){
      const a = pts[i - 1], b = pts[i];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
      const diff = (d - SEG) / d;
      const wa = a.pin || a === drag ? 0 : 1, wb = b.pin || b === drag ? 0 : 1;
      const w = wa + wb; if(!w) continue;
      a.x += dx * diff * wa / w; a.y += dy * diff * wa / w;
      b.x -= dx * diff * wb / w; b.y -= dy * diff * wb / w;
    }
    if(drag && lastPointer){ drag.x = lastPointer.x; drag.y = lastPointer.y; }
  }
  // a hard yank pulls a hook out (the left hook holds): when the hand is farther from a hook
  // than the length of cord between them allows, that hook lets go
  if(drag){
    const di = pts.indexOf(drag);
    pts.forEach((p, i)=>{
      if(!p.pin || p.pin.fixed) return;
      const rest = Math.abs(i - di) * SEG;
      if(Math.hypot(drag.x - p.x, drag.y - p.y) > rest * 1.08 + 24) p.pin = null;
    });
    // bring a piece of the garland to an empty hook and it hangs on it again
    const hook = freeHookNear(drag.x, drag.y, 26);
    if(hook){ drag.pin = hook; drag = null; document.documentElement.classList.remove('garland-dragging'); }
  }
  // ornaments: little pendulums driven by the cord's motion
  for(const o of items){
    const p = pts[o.i];
    const ax = (p.x - p.px) / dt;
    o.vel += (-o.ang * 60 - ax * 0.05) * dt;
    o.vel *= 0.96;
    o.ang += o.vel * dt;
    o.ang = Math.max(-1.1, Math.min(1.1, o.ang));
  }
}

function hookTaken(h){ return pts.some((p)=> p.pin === h); }
function freeHookNear(x, y, r){
  for(const h of hooks){ if(!hookTaken(h) && Math.hypot(h.x - x, h.y - y) < r) return h; }
  return null;
}

function draw(){
  const w = window.innerWidth, h = window.innerHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // cord
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#26271f';
  ctx.lineWidth = Math.max(2, 3.2 * k);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for(let i = 1; i < pts.length - 1; i++){
    const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  ctx.stroke();
  // the little nails; an empty one stays visible so the garland can be hung back on it
  for(const h of hooks){
    ctx.fillStyle = '#8a7a5c';
    ctx.beginPath(); ctx.arc(h.x, h.y, 2.6 * k + 1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(h.x - 0.8, h.y - 0.8, 1 * k + 0.4, 0, Math.PI * 2); ctx.fill();
  }
  if(!atlas.complete) return;
  const sc = 0.22 * k / ATLAS_SCALE;  // ornaments drawn at about 30% of the original strip
  for(const o of items){
    const p = pts[o.i]; const [sx, sy, sw, sh, axp, ayp] = o.s;
    // tilt along the cord a little, plus the swing
    const a = pts[Math.max(0, o.i - 1)], b = pts[Math.min(pts.length - 1, o.i + 1)];
    const cordAng = Math.atan2(b.y - a.y, b.x - a.x);
    const lean = Math.max(-0.35, Math.min(0.35, (cordAng > Math.PI / 2 ? cordAng - Math.PI : cordAng < -Math.PI / 2 ? cordAng + Math.PI : cordAng) * 0.35));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(o.ang + lean);
    ctx.drawImage(atlas, sx, sy, sw, sh, -axp * sc, -ayp * sc, sw * sc, sh * sc);
    ctx.restore();
  }
}

function frame(now){
  if(!running) return;
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  acc += dt;
  while(acc >= STEP){ step(STEP); acc -= STEP; }
  draw();
  raf = requestAnimationFrame(frame);
}

function resize(){
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  const stage = document.getElementById('welcomeStage').getBoundingClientRect();
  k = isMobile() ? 0.62 : Math.max(0.6, Math.min(1.2, stage.width / 1440));
}

function nearest(x, y, r){
  let best = null, bd = r * r;
  for(const p of pts){ const d = (p.x - x) ** 2 + (p.y - y) ** 2; if(d < bd){ bd = d; best = p; } }
  // also grab by an ornament body (they hang below the cord)
  if(!best){
    const sc = 0.22 * k / ATLAS_SCALE;
    for(const o of items){
      const p = pts[o.i], hgt = o.s[3] * sc;
      if(Math.abs(x - p.x) < o.s[2] * sc * 0.45 && y > p.y && y < p.y + hgt){ best = p; break; }
    }
  }
  return best;
}

function onDown(e){
  if(!running) return;
  const p = nearest(e.clientX, e.clientY, 22);
  if(!p) return;
  e.preventDefault(); e.stopPropagation();
  drag = p.pin && p.pin.fixed ? null : p;
  if(p.pin && !p.pin.fixed){ /* grabbing a hook itself pulls it out */ p.pin = null; }
  lastPointer = { x: e.clientX, y: e.clientY };
  document.documentElement.classList.add('garland-dragging');
}
function onMove(e){
  if(!running) return;
  const prev = lastPointer;
  lastPointer = { x: e.clientX, y: e.clientY };
  if(drag) return;
  // brushing past the garland pushes it
  if(prev){
    // ignore jumps (a tap somewhere else, the cursor entering the window) and cap the push
    let vx = lastPointer.x - prev.x, vy = lastPointer.y - prev.y;
    const sp = Math.hypot(vx, vy);
    if(sp > 80) { vx = vy = 0; } else if(sp > 18){ vx *= 18 / sp; vy *= 18 / sp; }
    for(const p of pts){
      if(p.pin) continue;
      const d = Math.hypot(p.x - e.clientX, p.y - e.clientY);
      if(d < 30){ const f = (1 - d / 30) * 0.5; p.px -= vx * f; p.py -= vy * f; }
    }
  }
  const near = nearest(e.clientX, e.clientY, 18);
  document.documentElement.classList.toggle('garland-hover', Boolean(near));
}
function onUp(){
  if(drag){
    const hook = freeHookNear(drag.x, drag.y, 36);
    if(hook) drag.pin = hook;
  }
  drag = null;
  document.documentElement.classList.remove('garland-dragging');
}
window.addEventListener('pointerdown', onDown, { capture: true, passive: false });
window.addEventListener('pointermove', onMove, { passive: true });
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
// a click that started on the garland must not also press the link underneath
window.addEventListener('click', (e)=>{ if(document.documentElement.classList.contains('garland-dragging')) e.preventDefault(); }, true);

function start(){
  if(running) return;
  running = true;
  canvas.classList.add('is-on');
  resize(); build();
  last = 0; acc = 0;
  raf = requestAnimationFrame(frame);
}
function stop(){
  running = false;
  cancelAnimationFrame(raf);
  canvas.classList.remove('is-on');
}
let resizeTimer = 0;
window.addEventListener('resize', ()=>{
  if(!running) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(()=>{ resize(); build(); }, 150);
});
document.addEventListener('visibilitychange', ()=>{ last = 0; });

function sync(){ (page.dataset.edition === 'xmas') ? start() : stop(); }
new MutationObserver(sync).observe(page, { attributes: true, attributeFilter: ['data-edition'] });
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=> requestAnimationFrame(sync));
else requestAnimationFrame(sync);
