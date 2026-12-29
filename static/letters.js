// Click a letter of the title to knock it, and any close by, loose. Each loose letter is a box
// of four points held together by distance constraints and moved by Verlet integration. Once
// they have all lain still for a while they fly home.

const GRAVITY = 2400; // px/s²
const STEP = 1 / 120;
const BOUNCE = 0.35;
const FRICTION = 0.25;
const REST_TIME = 2.5; // s
const RETURN_TIME = 0.6; // s
const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];

const measure = document.createElement("canvas").getContext("2d");
const loose = new Map(); // letter element -> body
let last = 0;
let owed = 0;
let still = 0;
let returning = null; // s since the letters set off home

const centre = (body) => ({
  x: body.points.reduce((sum, p) => sum + p.x, 0) / 4,
  y: body.points.reduce((sum, p) => sum + p.y, 0) / 4,
});

function makeBody(el) {
  // Only ever measured in place, before the letter has a transform. The box fits the glyph's
  // ink, which is smaller than its element.
  const r = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const m = measure.measureText(el.textContent);
  const baseline = (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  const originX = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
  const originY = baseline + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2;
  const x = r.left + scrollX + originX;
  const y = r.top + scrollY + originY;
  const w = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) / 2;
  const h = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 2;
  const corners = [[-w, -h], [w, -h], [w, h], [-w, h]];
  return {
    home: { x, y },
    origin: `${originX}px ${originY}px`,
    radius: Math.min(w, h),
    points: corners.map(([dx, dy]) => ({ x: x + dx, y: y + dy, px: x + dx, py: y + dy })),
    lengths: EDGES.map(([a, b]) =>
      Math.hypot(corners[a][0] - corners[b][0], corners[a][1] - corners[b][1])),
  };
}

function kick(body, from, strength) {
  const c = centre(body);
  const angle = Math.atan2(c.y - from.y, c.x - from.x);
  const vx = Math.cos(angle) * strength + (Math.random() - 0.5) * 300;
  const vy = Math.sin(angle) * strength * 0.5 - strength;
  const spin = (Math.random() - 0.5) * 16;
  for (const p of body.points) {
    p.px = p.x - (vx - (p.y - c.y) * spin) * STEP;
    p.py = p.y - (vy + (p.x - c.x) * spin) * STEP;
  }
}

function step() {
  const floor = scrollY + innerHeight;
  const right = document.documentElement.clientWidth;
  const bodies = [...loose.values()];
  let moved = 0;

  for (const { points } of bodies) {
    for (const p of points) {
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      moved = Math.max(moved, Math.hypot(vx, vy) / STEP);
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + GRAVITY * STEP * STEP;
    }
  }

  for (let pass = 0; pass < 6; pass++) {
    // Letters push each other apart as if they were round.
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = centre(bodies[i]);
        const b = centre(bodies[j]);
        const gap = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const overlap = bodies[i].radius + bodies[j].radius - gap;
        if (overlap <= 0) continue;
        const dx = ((b.x - a.x) / gap) * overlap * 0.25;
        const dy = ((b.y - a.y) / gap) * overlap * 0.25;
        for (const p of bodies[i].points) { p.x -= dx; p.y -= dy; }
        for (const p of bodies[j].points) { p.x += dx; p.y += dy; }
      }
    }
    for (const { points, lengths } of bodies) {
      EDGES.forEach(([i, j], e) => {
        const a = points[i];
        const b = points[j];
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const share = (length - lengths[e]) / length / 2;
        const dx = (b.x - a.x) * share;
        const dy = (b.y - a.y) * share;
        a.x += dx; a.y += dy;
        b.x -= dx; b.y -= dy;
      });
      for (const p of points) {
        if (p.y > floor) {
          const vy = p.y - p.py;
          p.y = floor;
          // Slow landings do not bounce, so that letters come to rest.
          p.py = floor + (vy > 150 * STEP ? vy * BOUNCE : 0);
          p.px += (p.x - p.px) * FRICTION;
        }
        if (p.x < 0 || p.x > right) {
          const vx = p.x - p.px;
          p.x = p.x < 0 ? 0 : right;
          p.px = p.x + vx * BOUNCE;
        }
      }
    }
  }

  still = moved < 40 ? still + STEP : 0;
}

function pose(body) {
  const c = centre(body);
  const [a, b] = body.points;
  return { x: c.x - body.home.x, y: c.y - body.home.y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

function draw(share) {
  for (const [el, body] of loose) {
    const { x, y, angle } = pose(body);
    el.style.transform = `translate(${x * share}px, ${y * share}px) rotate(${angle * share}rad)`;
  }
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  if (returning === null) {
    for (owed += dt; owed >= STEP; owed -= STEP) step();
    draw(1);
    if (still > REST_TIME) returning = 0;
  } else {
    returning += dt;
    const t = Math.min(returning / RETURN_TIME, 1);
    draw(1 - t * t * (3 - 2 * t));
    if (t === 1) {
      for (const el of loose.keys()) {
        el.style.transform = "";
        el.classList.remove("loose");
      }
      loose.clear();
      return;
    }
  }
  requestAnimationFrame(frame);
}

for (const el of document.querySelectorAll(".letter")) {
  // Clicking quickly should not select the title.
  el.addEventListener("mousedown", (event) => event.preventDefault());
  el.addEventListener("click", (event) => {
    if (returning !== null && loose.size) return;
    const from = { x: event.pageX, y: event.pageY + 10 };
    const reach = parseFloat(getComputedStyle(el).fontSize);
    const idle = loose.size === 0;
    for (const other of document.querySelectorAll(".letter")) {
      const body = loose.get(other) ?? makeBody(other);
      const c = centre(body);
      const distance = Math.hypot(c.x - from.x, c.y - from.y);
      if (other !== el && distance > reach) continue;
      loose.set(other, body);
      other.classList.add("loose");
      other.style.transformOrigin = body.origin;
      kick(body, from, 700 - 300 * Math.min(distance / reach, 1));
    }
    still = 0;
    if (idle) {
      returning = null;
      owed = 0;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  });
}
