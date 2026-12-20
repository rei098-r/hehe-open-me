const NS = "http://www.w3.org/2000/svg";
const stemsL = document.getElementById("stems");
const leavesL = document.getElementById("leaves");
const flowersL = document.getElementById("flowers");
const note = document.getElementById("note");
const replay = document.getElementById("replay");

const SEED = 2;            // change this number for a different bunch
const BASE_X = 400, BASE_Y = 712;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeBack = (t) => {
  const c1 = 1.2, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const f1 = (n) => n.toFixed(1);
const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function el(name, attrs, parent) {
  const node = document.createElementNS(NS, name);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(node);
  return node;
}

/* look of each branch level: main stem -> side branch -> twig -> tiny twig */
const WIDTH = [3, 1.7, 1.1, 0.8];
const COLOR = ["#5f8a66", "#699470", "#739d79", "#7da683"];
const KIDS  = [4, 3, 2, 0];
const PETAL_FILLS = ["#ffffff", "#fffaf2", "#f4f8ff", "#fffdf7"];

let rand = rng(SEED);
let stems = [], leaves = [], flowers = [], tie = null;
let endTime = 0, noteAt = 0;
let T0 = performance.now();

/* ---------- building ---------- */

function curveLength(x0, y0, cx, cy, x1, y1) {
  let len = 0, px = x0, py = y0;
  for (let i = 1; i <= 12; i++) {
    const t = i / 12, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
    const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    len += Math.hypot(x - px, y - py);
    px = x; py = y;
  }
  return len;
}

/* kraft-paper twine tied round the stems */
function makeTie() {
  const g = el("g", { opacity: 0 }, leavesL);
  const y = BASE_Y - 40;
  el("path", { d: `M${BASE_X - 17} ${y} L${BASE_X + 17} ${y - 2} L${BASE_X + 18} ${y + 16} L${BASE_X - 16} ${y + 18}Z`, fill: "#c9a27e" }, g);
  el("path", { d: `M${BASE_X - 15} ${y + 5} L${BASE_X + 16} ${y + 3} M${BASE_X - 15} ${y + 11} L${BASE_X + 17} ${y + 9}`, stroke: "#a8825d", "stroke-width": 1, fill: "none" }, g);
  el("path", { d: `M${BASE_X + 2} ${y + 9} C${BASE_X + 16} ${y - 8} ${BASE_X + 34} ${y + 2} ${BASE_X + 2} ${y + 10} C${BASE_X - 14} ${y - 8} ${BASE_X - 32} ${y + 4} ${BASE_X + 2} ${y + 10}Z`, fill: "#d9b48f", stroke: "#a8825d", "stroke-width": 0.8 }, g);
  el("path", { d: `M${BASE_X + 1} ${y + 12} C${BASE_X - 2} ${y + 28} ${BASE_X - 10} ${y + 40} ${BASE_X - 14} ${y + 46} M${BASE_X + 3} ${y + 12} C${BASE_X + 6} ${y + 28} ${BASE_X + 12} ${y + 38} ${BASE_X + 16} ${y + 44}`, fill: "none", stroke: "#d9b48f", "stroke-width": 2, "stroke-linecap": "round" }, g);
  return g;
}

function build() {
  [stemsL, leavesL, flowersL].forEach((l) => (l.innerHTML = ""));
  stems = []; leaves = []; flowers = []; endTime = 0;
  rand = rng(SEED);

  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 1.7 + (rand() - 0.5) * 0.18;
    const L = 520 - Math.abs(a) * 150 + rand() * 50;
    addBranch(BASE_X + (rand() - 0.5) * 14, BASE_Y, a, L, 0, 0.07 * i);
  }
  tie = makeTie();
  noteAt = endTime * 0.8;
}

function addBranch(x0, y0, a, L, depth, t0) {
  const bend = (rand() - 0.5) * (depth ? 0.9 : 0.5);
  const a1 = a + bend;
  const cx = x0 + Math.sin(a) * L * 0.55, cy = y0 - Math.cos(a) * L * 0.55;
  const x1 = x0 + Math.sin(a1) * L,       y1 = y0 - Math.cos(a1) * L;

  const path = el("path", {
    d: `M${f1(x0)} ${f1(y0)} Q${f1(cx)} ${f1(cy)} ${f1(x1)} ${f1(y1)}`,
    fill: "none", stroke: COLOR[depth], "stroke-width": WIDTH[depth],
    "stroke-linecap": "butt",
  }, stemsL);
  const len = curveLength(x0, y0, cx, cy, x1, y1);
  path.setAttribute("stroke-dasharray", f1(len + 1));
  path.setAttribute("stroke-dashoffset", f1(len + 1));
  const dur = L / (depth ? 210 : 260) + 0.15;
  stems.push({ path, len: len + 1, t0, dur, done: false });

  const pointAt = (t) => {
    const u = 1 - t;
    const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx);
    const dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
    return { x: u * u * x0 + 2 * u * t * cx + t * t * x1, y: u * u * y0 + 2 * u * t * cy + t * t * y1, ang: Math.atan2(dx, -dy) };
  };

  /* tiny narrow leaves in pairs on the main stems and side branches */
  if (depth <= 1) {
    (depth === 0 ? [0.16, 0.3, 0.45] : [0.4]).forEach((fr) => {
      const p = pointAt(fr);
      const len = depth === 0 ? 32 - fr * 14 : 16;
      [-1, 1].forEach((sg) =>
        addLeaf(p.x, p.y, p.ang + sg * (0.85 + rand() * 0.3), len * (0.8 + rand() * 0.4), t0 + dur * fr));
    });
  }

  /* side branches, unevenly spaced */
  let kids = KIDS[depth];
  if (kids) kids = Math.max(1, kids + (rand() < 0.45 ? 1 : 0) - (rand() < 0.2 ? 1 : 0));
  for (let i = 0; i < kids; i++) {
    const fr = Math.min(0.97, 0.28 + (0.68 * (i + rand() * 0.7)) / kids);
    const p = pointAt(fr);
    const side = (i % 2 ? 1 : -1) * (rand() < 0.15 ? -1 : 1);
    const ca = (p.ang + side * (0.45 + rand() * 0.55)) * 0.85;
    const cl = L * (depth === 0 ? 0.26 + rand() * 0.14 : 0.3 + rand() * 0.2);
    addBranch(p.x, p.y, ca, cl, depth + 1, t0 + dur * fr);
  }

  /* a flower at the tip of most branches */
  const tipChance = [1, 0.75, 0.55, 1][depth];
  if (rand() < tipChance) {
    const size = depth === 3 ? 0.62 + rand() * 0.22 : 0.72 + rand() * 0.26;
    addFlower(x1, y1, t0 + dur + rand() * 0.25, size);
    if (depth === 3 && rand() < 0.2) {
      const ang = rand() * Math.PI * 2, r = 6 + rand() * 4;
      addFlower(x1 + Math.cos(ang) * r, y1 + Math.sin(ang) * r, t0 + dur + 0.1 + rand() * 0.3, 0.5 + rand() * 0.2);
    }
  }
}

function addLeaf(x, y, a, len, t) {
  const g = el("g", { transform: "scale(0)" }, leavesL);
  el("path", {
    d: `M0 0 C${f1(len * 0.3)} ${f1(-len * 0.1)} ${f1(len * 0.7)} ${f1(-len * 0.09)} ${f1(len)} 0 C${f1(len * 0.7)} ${f1(len * 0.09)} ${f1(len * 0.3)} ${f1(len * 0.1)} 0 0Z`,
    fill: rand() < 0.5 ? "#659068" : "#74a073",
  }, g);
  leaves.push({ g, x, y, deg: (a * 180) / Math.PI - 90, t, done: false });
}

function petalPath() {
  const R = 10;
  let d = "";
  for (let k = 0; k < 5; k++) {
    const phi = ((k * 72 + (rand() - 0.5) * 18) * Math.PI) / 180;
    const len = R * (0.85 + rand() * 0.25), w = len * 0.46;
    const c = Math.cos(phi), s = Math.sin(phi);
    const P = (x, y) => `${f1(x * c - y * s)} ${f1(x * s + y * c)}`;
    d += `M0 0 C${P(-w * 0.9, -len * 0.3)} ${P(-w, -len * 0.9)} ${P(0, -len)} C${P(w, -len * 0.9)} ${P(w * 0.9, -len * 0.3)} 0 0Z`;
  }
  return d;
}

function addFlower(x, y, t0, size) {
  if (t0 + 1.3 > endTime) endTime = t0 + 1.3;
  const justBud = rand() < 0.16;
  const g = el("g", { transform: `translate(${f1(x)} ${f1(y)}) rotate(${f1(rand() * 360)})` }, flowersL);
  const bud = el("circle", { r: justBud ? 3.4 : 2.6, fill: justBud ? "#e8f1dc" : "#cfe0bf", opacity: 0, transform: "scale(0)" }, g);
  let pg = null;
  if (!justBud) {
    pg = el("g", { transform: "scale(0)" }, g);
    el("path", { d: petalPath(), fill: PETAL_FILLS[Math.floor(rand() * PETAL_FILLS.length)], stroke: "rgba(176,128,40,0.4)", "stroke-width": 0.5 }, pg);
    el("circle", { r: 2, fill: "#dde07f" }, pg);
  }
  flowers.push({ bud, pg, t0, size, justBud, done: false });
}

/* ---------- animating ---------- */

function render(now) {
  for (const s of stems) {
    if (s.done) continue;
    const p = clamp((now - s.t0) / s.dur);
    s.path.setAttribute("stroke-dashoffset", f1(s.len * (1 - p)));
    if (p >= 1) s.done = true;
  }

  for (const l of leaves) {
    if (l.done || now < l.t) continue;
    const g = easeOut(clamp((now - l.t) / 0.5));
    l.g.setAttribute("transform", `translate(${f1(l.x)} ${f1(l.y)}) rotate(${f1(l.deg)}) scale(${g})`);
    if (g >= 1) l.done = true;
  }

  for (const f of flowers) {
    if (f.done) continue;
    const k = now - f.t0;
    if (k < 0) continue;
    const b = easeOut(clamp(k / 0.3));
    if (f.justBud) {
      f.bud.setAttribute("opacity", 1);
      f.bud.setAttribute("transform", `scale(${b})`);
      if (k > 0.4) f.done = true;
      continue;
    }
    const p = easeBack(clamp((k - 0.2) / 0.7));
    f.bud.setAttribute("transform", `scale(${b})`);
    f.bud.setAttribute("opacity", 1 - clamp(p * 1.5));
    f.pg.setAttribute("transform", `scale(${f.size * p})`);
    if (k > 1.3) {
      f.bud.setAttribute("opacity", 0);
      f.pg.setAttribute("transform", `scale(${f.size})`);
      f.done = true;
    }
  }

  if (tie) tie.setAttribute("opacity", clamp((now - 0.8) / 0.5));
}

function frame(ts) {
  const now = (ts - T0) / 1000;
  render(now);
  if (now > noteAt) note.classList.add("show");
  requestAnimationFrame(frame);
}

function start() {
  note.classList.remove("show");
  T0 = performance.now();
}

/* floating specks */
const dust = document.getElementById("dust");
for (let i = 0; i < 24; i++) {
  const s = document.createElement("span");
  const size = 2 + Math.random() * 3;
  s.style.cssText =
    `left:${Math.random() * 100}%;width:${size}px;height:${size}px;` +
    `animation-duration:${9 + Math.random() * 10}s;animation-delay:${Math.random() * 10}s;` +
    `--sway:${(Math.random() - 0.5) * 120}px`;
  dust.appendChild(s);
}

replay.addEventListener("click", () => { build(); start(); });

build();
start();
requestAnimationFrame(frame);