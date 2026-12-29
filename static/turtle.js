// The title's cursor wanders off as a turtle, laying a line behind it and turning only by right
// angles. It keeps to the empty parts of the first screenful, off the page's text, and now and
// then plants a link to a Wikipedia article (topics.js). It runs a Logo program that it makes up as
// it goes, which is listed in a corner: each command is printed just before it is carried out.
import topics from "./topics.js";

const CELL = 24; // px between the corners it can turn at
const SPEED = 70; // px/s
const TURN_TIME = 0.18; // s
const READ_TIME = 0.3; // s between printing a command and carrying it out
const PLANT_TIME = 0.9; // s it stops for to plant a topic
const LEAVE_AFTER = 1.8; // s until it leaves the cursor
const FIRST_TOPIC = 4; // s until its first topic, and between topics from then on
const TOPIC_EVERY = 14;
const TRAIL = 90; // cells the line behind it is long
const LINES = 8; // of the program kept, the oldest of them faded out of sight
const DOT = 4.5; // px, the radius of the dot that marks where a topic was planted
const HEADINGS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const cursor = document.querySelector(".cursor");
const canvas = document.createElement("canvas");
canvas.className = "turtle";
canvas.ariaHidden = "true";
const ctx = canvas.getContext("2d");
const planted = document.createElement("aside");
planted.ariaLabel = "Random Wikipedia articles";
const listing = document.createElement("div");
listing.className = "program";
listing.ariaHidden = "true";
const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent");

let width, height, origin, obstacles;
let trail, laid, heading, angle, along, untilTopic;
let program, command, delay; // commands to come, the one being carried out, and s until it is
let labels = [];
let deck = [];
let last;
let generation = 0;

const place = ([x, y]) => [origin.x + x * CELL, origin.y + y * CELL];
const overlaps = (a, b) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

function pageRect(r, margin) {
  return {
    left: r.left + scrollX - margin,
    right: r.right + scrollX + margin,
    top: r.top + scrollY - margin,
    bottom: r.bottom + scrollY + margin,
  };
}

/**
 * The opacity of what the turtle put down `age` cells ago. The line and the topics on it share
 * this, so that a topic always looks as faded as the line at its dot.
 */
const left = (age) => Math.max(1 - age / (TRAIL - 1), 0);

/** Where the page's text is, line by line. */
function findText() {
  const range = document.createRange();
  const rects = [];
  for (const el of document.querySelectorAll("nav a, .word, main h2, main p, main time")) {
    range.selectNodeContents(el);
    for (const r of range.getClientRects()) rects.push(pageRect(r, 7));
  }
  // The cursor is in the last word, but the turtle has to get out of it.
  const c = pageRect(cursor.getBoundingClientRect(), 0);
  return rects.map((r) =>
    overlaps(r, c) && r.right >= c.right ? { ...r, right: c.left } : r);
}

function isFree(node) {
  const [x, y] = place(node);
  return x > 10 && y > 10 && x < width - 10 && y < height - 10 &&
    ![...obstacles, ...labels.map((l) => l.rect)].some((r) =>
      x > r.left && x < r.right && y > r.top && y < r.bottom);
}

const isTrail = ([x, y]) => trail.some(([tx, ty]) => tx === x && ty === y);

/** How far it could go from its corner along `h`, up to `most` cells. */
function room(h, most, crossTrail) {
  const [dx, dy] = HEADINGS[h];
  const [x, y] = trail.at(-1);
  let n = 0;
  while (n < most) {
    const node = [x + dx * (n + 1), y + dy * (n + 1)];
    if (!isFree(node) || (!crossTrail && isTrail(node))) break;
    n++;
  }
  return n;
}

/** Picks which way to go next and how far, and adds the commands for it to the program. */
function planRun() {
  const most = 3 + Math.floor(Math.random() * 9);
  // It would rather not cross its own line, or turn back on itself.
  const sides = Math.random() < 0.5 ? [1, 3] : [3, 1];
  for (const crossTrail of [false, true]) {
    const options = [...sides, 0, 2]
      .filter((turn) => turn !== 2 || crossTrail)
      .map((turn) => ({ turn, n: room((heading + turn) % 4, most, crossTrail) }))
      .filter((o) => o.n > 0);
    const best = options.find((o) => o.n >= 3) ?? options.sort((a, b) => b.n - a.n)[0];
    if (best) {
      if (best.turn) program.push(turnBy(best.turn));
      program.push(forward(best.n));
      return;
    }
  }
  // Hemmed in, until some of its line or a topic fades. (Logo waits in 60ths of a second.)
  program.push(pause("wait 60", 1));
}

// The commands: what each is printed as, and how it is carried out. `run` is called every frame
// with the seconds since the last until it returns true.

const pause = (text, seconds) => ({ text, run: (dt) => (seconds -= dt) <= 0 });

/** Turns right by `quarters` of a turn. */
function turnBy(quarters) {
  const to = angle + ((quarters === 3 ? -1 : quarters) * Math.PI) / 2;
  return {
    text: quarters === 3 ? "left 90" : `right ${quarters * 90}`,
    run(dt) {
      const most = (Math.PI / 2 / TURN_TIME) * dt;
      angle += Math.max(-most, Math.min(most, to - angle));
      if (Math.abs(to - angle) > 0.001) return false;
      heading = (heading + quarters) % 4;
      return true;
    },
  };
}

function forward(cells) {
  return {
    text: `forward ${cells * CELL}`,
    run(dt) {
      along += (SPEED * dt) / CELL;
      if (along < 1) return false;
      along = 0;
      const [dx, dy] = HEADINGS[heading];
      const [x, y] = trail.at(-1);
      trail.push([x + dx, y + dy]);
      laid++;
      if (trail.length > TRAIL) trail.shift();
      return --cells === 0;
    },
  };
}

function plant({ link, rect }) {
  let time = PLANT_TIME;
  return {
    text: `label "${link.textContent}"`,
    run(dt) {
      if (time === PLANT_TIME) {
        planted.append(link);
        labels.push({ link, rect, dot: trail.at(-1), at: laid, shown: 1 });
      }
      time -= dt;
      return time <= 0;
    },
  };
}

/** Prints a command at the foot of the listing, moving the others up. */
function print(text) {
  const line = document.createElement("div");
  line.textContent = text;
  listing.firstChild.append(line);
  while (listing.firstChild.childElementCount > LINES) listing.firstChild.firstChild.remove();
  listing.firstChild.getAnimations().forEach((a) => a.cancel());
  listing.firstChild.animate(
    [{ transform: `translateY(${line.offsetHeight}px)` }, { transform: "none" }],
    { duration: 200, easing: "ease-out" },
  );
}

/** Puts the listing in a bottom corner that is clear of the page's text, if there is one. */
function placeListing() {
  listing.replaceChildren(document.createElement("div"));
  const { offsetWidth: w, offsetHeight: h } = listing;
  const gap = Math.min(24, (width - w) / 2);
  // The right, away from the posts; but on a phone, in line with them.
  const spots = width < 640 ? [Math.min(20, gap)] : [width - w - gap, gap];
  const top = height - h - gap;
  listing.style.top = `${top}px`;
  for (const x of spots) {
    const rect = { left: x - 10, right: x + w + 10, top: top - 10, bottom: height };
    if (obstacles.some((r) => overlaps(r, rect))) continue;
    listing.style.left = `${x}px`;
    listing.style.visibility = "";
    obstacles.push(rect);
    return;
  }
  listing.style.visibility = "hidden";
}

/** A link to a topic, and a place for it beside the turtle, if there is room for one. */
function findTopic() {
  if (!deck.length) deck = topics.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map((t) => t[1]);
  const title = deck.at(-1);
  const link = document.createElement("a");
  link.className = "topic";
  link.href = "https://en.wikipedia.org/wiki/" + encodeURIComponent(title.replaceAll(" ", "_"));
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = title;
  planted.append(link);

  const { offsetWidth: w, offsetHeight: h } = link;
  const [x, y] = place(trail.at(-1));
  const spots = [[x + 14, y - h / 2], [x - w - 14, y - h / 2], [x - w / 2, y + 14], [x - w / 2, y - h - 14]];
  for (const [left, top] of spots) {
    const rect = { left: left - 6, right: left + w + 6, top: top - 6, bottom: top + h + 6 };
    const clear = rect.left > 0 && rect.top > 0 && rect.right < width && rect.bottom < height &&
      ![...obstacles, ...labels.map((l) => l.rect)].some((r) => overlaps(r, rect)) &&
      !trail.some((node) => {
        const [tx, ty] = place(node);
        return overlaps(rect, { left: tx, right: tx, top: ty, bottom: ty });
      });
    if (!clear) continue;
    link.style.left = `${left}px`;
    link.style.top = `${top}px`;
    deck.pop();
    link.remove();
    return { link, rect };
  }
  link.remove();
}

/** Fades each topic with the piece of line it was planted on, unless it is about to be used. */
function fadeTopics(dt) {
  for (const label of labels) {
    const { link } = label;
    const target = link.matches(":hover, :focus-visible") ? 1 : left(laid - label.at + along);
    // Never faster than this, so that one let go of late does not just vanish.
    label.shown += Math.min(Math.max(target - label.shown, -2 * dt), 4 * dt);
    link.style.opacity = label.shown;
    if (label.shown <= 0) link.remove();
  }
  labels = labels.filter((l) => l.shown > 0);
}

function advance(dt) {
  untilTopic -= dt;
  if (!command) {
    if (!program.length) {
      const topic = untilTopic <= 0 && findTopic();
      if (topic) {
        untilTopic = TOPIC_EVERY;
        program.push(plant(topic));
      } else {
        planRun();
      }
    }
    command = program.shift();
    delay = READ_TIME;
    print(command.text);
  }
  if (delay > 0) delay -= dt;
  else if (command.run(dt)) command = null;
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  const [dx, dy] = HEADINGS[heading];
  const [x, y] = place(trail.at(-1));
  const head = [x + dx * along * CELL, y + dy * along * CELL];
  const line = [...trail.map(place), head];

  // Brightest at the turtle, fading steadily to nothing at the tail.
  ctx.strokeStyle = ctx.fillStyle = accent;
  ctx.lineWidth = 2.2;
  for (let i = 1; i < line.length; i++) {
    // How far back this cell ends, to a fraction, so that it fades smoothly.
    const age = i < trail.length ? trail.length - 1 - i + along : 0;
    const [x0, y0] = line[i - 1];
    const [x1, y1] = line[i];
    // Starts half its width early where it turns, to fill the corner.
    const corner = i > 1 && x1 !== line[i - 2][0] && y1 !== line[i - 2][1] ? 1.1 : 0;
    ctx.globalAlpha = left(age);
    ctx.beginPath();
    ctx.moveTo(x0 - Math.sign(x1 - x0) * corner, y0 - Math.sign(y1 - y0) * corner);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // A dot on the line for each topic, and a stem from it to the nearest edge of its label.
  ctx.lineWidth = 1;
  for (const { link, dot, shown } of labels) {
    const [px, py] = place(dot);
    const { offsetLeft: l, offsetTop: t, offsetWidth: w, offsetHeight: h } = link;
    ctx.globalAlpha = shown;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(Math.min(Math.max(px, l), l + w), Math.min(Math.max(py, t), t + h));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, DOT, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(...head);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, -7);
  ctx.lineTo(-7, 7);
  ctx.fill();
  ctx.restore();
}

/** Sends the turtle out from the cursor, on a page of the size it is now. */
function start() {
  const mine = ++generation;
  width = document.documentElement.clientWidth;
  height = innerHeight;
  const ratio = devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.scale(ratio, ratio);

  const c = pageRect(cursor.getBoundingClientRect(), 0);
  origin = { x: (c.left + c.right) / 2, y: (c.top + c.bottom) / 2 };
  planted.replaceChildren();
  labels = [];
  obstacles = findText();
  trail = [[0, 0]];
  laid = 0;
  heading = 0;
  angle = 0;
  along = 0;
  placeListing();
  command = null;
  const out = room(0, 3, false);
  program = out ? [forward(out)] : [];
  untilTopic = FIRST_TOPIC;
  cursor.classList.add("vacant");
  last = performance.now();
  requestAnimationFrame(function frame(now) {
    if (mine !== generation) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    advance(dt);
    fadeTopics(dt);
    last = now;
    draw();
    requestAnimationFrame(frame);
  });
}

const still = matchMedia("(prefers-reduced-motion: reduce)");
if (!still.matches) {
  await document.fonts.ready;
  setTimeout(() => {
    document.body.append(canvas, listing, planted);
    start();
    // Phones resize the view's height as their address bar comes and goes.
    addEventListener("resize", () => {
      if (document.documentElement.clientWidth !== width) start();
    });
  }, LEAVE_AFTER * 1000);
}
