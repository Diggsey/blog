// Going between pages flies along a pipe, as stick-suicide-2's menu does (src/menu/flight.rs).
// The pages lie on one canvas, a post below and to the right of the page it is opened from. The
// pipe leaves the right of the link clicked, turns once, and comes down into the top of the
// post's link home. Going home lays the same pipe from the other end.
//
// The browser holds pictures of both pages (a cross-document view transition), and each frame
// this moves them and draws the pipe over them. It has to run before the page is first shown, so
// it is a plain script in the head. Without view transitions, links just work as usual.
{
  const SPEED = 1400; // px/s on average
  const MIN_FLIGHT = 0.6; // s
  const MAX_FLIGHT = 1; // s the pipe takes; the game has no limit, but nobody waits to read there
  const WIDTH = 2.2;
  const FADE = 2.5; // share a second
  const SETTLE = 0.55; // s the camera glides on for once the pipe is laid
  const HOMEWARD = 1.5; // times as long to lay the pipe going home, so that the camera, which
  // has to make room above it, keeps up
  const MARGIN = 0.12; // share of the screen, at its edges, that the head should keep out of
  const BEND = 45; // px either side of the corner over which the head turns
  const KEY = "flight-from";

  const root = document.documentElement;
  const ease = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  /**
   * One sweep from 0 to 1 as `q` goes from 0 to 1: it speeds up once and slows down once, and
   * the higher `n`, the earlier it is fastest and the longer it glides.
   */
  const sweep = (q, n) => (q <= 0 ? 0 : q >= 1 ? 1 : 1 - (1 - q) ** (n + 1) * (1 + (n + 1) * q));

  /**
   * Plans the camera's way along one axis, `far` in `time` seconds, as a single sweep: when it
   * sets off and its `n`, up to `most`. It picks the sweep that best keeps the head, which is at `heads` at
   * even steps over the first `laid` seconds, in the middle of a screen `size` across.
   */
  function plan(heads, laid, far, time, size, most) {
    let best = { cost: Infinity };
    for (let from = 0; from < laid * 0.8; from += laid / 40) {
      for (let n = 1; n <= most; n += 0.5) {
        let cost = 0;
        heads.forEach((head, i) => {
          const t = (laid * i) / (heads.length - 1);
          const off = Math.abs((head - far * sweep((t - from) / (time - from), n)) / size - 0.5);
          cost += off ** 2 + 40 * Math.max(off - (0.5 - MARGIN), 0) ** 2;
        });
        if (cost < best.cost) best = { cost, from, n };
      }
    }
    return (t) => far * sweep((t - best.from) / (time - best.from), best.n);
  }

  const isHome = () => root.dataset.page === "home";

  /** Where a pipe meets this page: beside the link to `url`, or over the link home. */
  function port(url) {
    if (!isHome()) {
      const r = document.querySelector(".home").getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top - 4 };
    }
    const link = [...document.querySelectorAll("main a")].find((a) => a.href === url);
    const r = [...(link ?? document.querySelector("h1")).getClientRects()].at(-1);
    return { x: r.right + 14, y: r.top + r.height / 2 };
  }

  /** Where the masthead is in the view of this page. */
  function masthead() {
    const { left, right, top, bottom } = document.querySelector(".masthead").getBoundingClientRect();
    return { left, right, top, bottom };
  }

  addEventListener("pageswap", (event) => {
    if (!event.viewTransition || !event.activation) return;
    const from = { home: isHome(), port: port(event.activation.entry.url), masthead: masthead() };
    sessionStorage.setItem(KEY, JSON.stringify(from));
  });

  addEventListener("pagereveal", (event) => {
    const from = JSON.parse(sessionStorage.getItem(KEY));
    sessionStorage.removeItem(KEY);
    // Only between the home page and another; anything else cross-fades.
    if (!event.viewTransition || !from || from.home === isHome()) return;

    // The canvas has its origin at the top left of the view of the page being left.
    const way = from.home ? 1 : -1;
    const page = { x: way * innerWidth, y: way * innerHeight };
    const here = port(navigation.activation?.from?.url);
    const start = from.port;
    const end = { x: page.x + here.x, y: page.y + here.y };
    const corner = from.home ? { x: end.x, y: start.y } : { x: start.x, y: end.y };
    const first = Math.hypot(corner.x - start.x, corner.y - start.y);
    const total = first + Math.hypot(end.x - corner.x, end.y - corner.y);
    const outward = Math.min(Math.max(total / SPEED, MIN_FLIGHT), MAX_FLIGHT);
    const laid = outward * (from.home ? 1 : HOMEWARD);
    const time = outward + SETTLE;

    const pointAt = (along) => along < first
      ? mix(start, corner, along / first)
      : mix(corner, end, (along - first) / (total - first));
    /** How much of the pipe is laid after `t` seconds. */
    const alongAt = (t) => ease(Math.min(t / laid, 1)) * total;
    const heads = Array.from({ length: 41 }, (_, i) => pointAt(alongAt((laid * i) / 40)));
    // Going home both sweeps have to start at once, which is too abrupt at their liveliest.
    const most = from.home ? 8 : 6;
    const cameraX = plan(heads.map((p) => p.x), laid, page.x, time, innerWidth, most);
    const cameraY = plan(heads.map((p) => p.y), laid, page.y, time, innerHeight, most);

    const canvas = document.createElement("canvas");
    canvas.className = "pipe";
    canvas.ariaHidden = "true";
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    const ctx = canvas.getContext("2d");
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.lineWidth = WIDTH;
    ctx.lineJoin = "round";
    const colour = (name) => getComputedStyle(root).getPropertyValue(name).trim();
    const accent = colour("--accent");
    const panel = colour("--panel");
    const border = colour("--border");
    ctx.strokeStyle = accent;
    const light = ctx.createRadialGradient(-10, 0, 0, -10, 0, 40);
    light.addColorStop(0, `color-mix(in srgb, ${accent} 60%, transparent)`);
    light.addColorStop(1, `color-mix(in srgb, ${accent} 0%, transparent)`);
    document.body.append(canvas);

    /**
     * Carries the masthead of a page on to both sides of the screen, so that it never seems to be
     * cut off where the page ends. `x` and `y` are where the page is on the screen. The pages are
     * a whole screen apart in height, so neither masthead runs into the other page.
     */
    function extend({ left, right, top, bottom }, x, y) {
      // Only the part in view is in the picture of the page.
      const from = Math.max(top, 0);
      const to = Math.min(bottom, innerHeight);
      if (to <= from) return;
      // Overlaps the page a little, or there would be a faint seam.
      const sides = [[0, x + left + 2], [x + right - 2, innerWidth]];
      for (const [a, b] of sides) {
        if (b <= a) continue;
        ctx.fillStyle = panel;
        ctx.fillRect(a, y + from, b - a, to - from);
        if (to < bottom) continue;
        ctx.fillStyle = border;
        ctx.fillRect(a, y + to - 1, b - a, 1);
      }
    }
    const arriving = masthead();

    /** Lays the pipe as far as it has got after `t` seconds, with the camera where it is then. */
    function show(t, glow) {
      const along = alongAt(t);
      const head = pointAt(along);
      const camera = { x: cameraX(t), y: cameraY(t) };
      root.style.setProperty("--old-page", `${-camera.x}px ${-camera.y}px`);
      root.style.setProperty("--new-page", `${page.x - camera.x}px ${page.y - camera.y}px`);

      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.shadowColor = "transparent";
      ctx.globalAlpha = 1;
      if (t < time) {
        extend(from.masthead, -camera.x, -camera.y);
        extend(arriving, page.x - camera.x, page.y - camera.y);
      }

      ctx.shadowColor = accent;
      ctx.shadowBlur = 10 * devicePixelRatio;
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.moveTo(start.x - camera.x, start.y - camera.y);
      if (along > first) ctx.lineTo(corner.x - camera.x, corner.y - camera.y);
      ctx.lineTo(head.x - camera.x, head.y - camera.y);
      ctx.stroke();

      // The head: the turtle's arrow in a pool of light, growing out of the link.
      const turned = ease(Math.min(Math.max((along - first + BEND) / (2 * BEND), 0), 1));
      const size = Math.min(along / 60, 1) * glow;
      ctx.save();
      ctx.translate(head.x - camera.x, head.y - camera.y);
      ctx.rotate(from.home ? (turned * Math.PI) / 2 : (-(1 + turned) * Math.PI) / 2);
      ctx.scale(size, size);
      ctx.fillStyle = light;
      ctx.fillRect(-50, -40, 80, 80);
      ctx.fillStyle = "#fff0cc";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-20, -8);
      ctx.lineTo(-20, 8);
      ctx.fill();
      ctx.restore();
    }

    root.style.setProperty("--flight", `${time}s`);
    root.classList.add("flown");
    event.viewTransition.types.add("flight");
    show(0, 1);

    let begun;
    let last;
    let glow = 1;
    function frame(now) {
      begun ??= now;
      const t = (now - begun) / 1000;
      // Once the pipe is laid it fades out.
      if (t > laid) glow *= Math.exp((-FADE * (now - last)) / 1000);
      show(t, glow);
      last = now;
      if (glow > 0.02) requestAnimationFrame(frame);
      else canvas.remove();
    }
    event.viewTransition.ready.then(() => requestAnimationFrame(frame), () => canvas.remove());
  });
}
