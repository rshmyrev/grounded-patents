// The walk: scrolling moves a camera over the photograph, then over the drawing sheet of the patent.
// Without JavaScript the same cards stand one under another.
(() => {
  const PHOTO = [2752, 2064];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const area = (r) => Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]);
  const cross = (a, b) =>
    area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
  const inPlace = (box, c) => [c.x + box[0] * c.s, c.y + box[1] * c.s, c.x + box[2] * c.s, c.y + box[3] * c.s];
  const union = (boxes) => [0, 1, 2, 3].map((i) => Math[i < 2 ? "min" : "max"](...boxes.map((b) => b[i])));

  // the height of a card with its longest answer open, so that it opens downwards and the line under the finger stays
  function room(card) {
    const all = [...card.querySelectorAll("details")], were = all.map((d) => d.open);
    card.style.maxHeight = "";
    all.forEach((d) => { d.open = false; });
    let h = card.offsetHeight;
    for (const d of all) { d.open = true; h = Math.max(h, card.offsetHeight); d.open = false; }
    all.forEach((d, i) => { d.open = were[i]; });
    return h;
  }

  // the title takes no more of the photograph than its words need: a wrapped line leaves the box wider than the text
  function fit(card) {
    card.style.width = "";
    if (W < 700) return;
    const words = document.createRange(), style = getComputedStyle(card);
    words.selectNodeContents(card.querySelector("h2"));
    card.style.width = `${Math.ceil(words.getBoundingClientRect().width + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)) + 1}px`;
  }

  // the places a card may take: four corners, on a narrow stage only the bottom
  function corners(card, W, H) {
    const w = card.offsetWidth, h = room(card), m = W < 700 ? 16 : Math.round(W * 0.04), v = W < 700 ? 16 : Math.round(H * 0.06);
    const all = [[m, H - v - h], [W - m - w, H - v - h], [m, v], [W - m - w, v]];
    return (W < 700 ? all.slice(0, 1) : all).map(([x, y]) => [x, y, x + w, y + h]);
  }

  // Find the closest camera that keeps `box` whole and clear of the card and cuts no other person at the edge, never farther than `least`.
  function look(box, size, people, card, W, H, limit, least = 0) {
    const [pw, ph] = size, pad = Math.min(W, H) * 0.03, bw = box[2] - box[0], bh = box[3] - box[1];
    const places = card ? corners(card, W, H) : [null];
    const most = Math.min((W - 2 * pad) / bw, (H - 2 * pad) / bh, limit);
    const photo = size === PHOTO;
    let best = null;
    for (let k = 1; k > 0.3; k -= 0.04) {
      const s = Math.max(most * k, least);
      for (let u = 0; u <= 1; u += 0.125)
        for (let v = 0; v <= 1; v += 0.125) {
          let x = pad + (W - 2 * pad - bw * s) * u - box[0] * s, y = pad + (H - 2 * pad - bh * s) * v - box[1] * s;
          if (photo) {
            x = pw * s >= W ? clamp(x, W - pw * s, 0) : (W - pw * s) / 2;
            y = ph * s >= H ? clamp(y, H - ph * s, 0) : clamp(y, 0, H - ph * s);
          }
          const c = { x, y, s }, stage = [0, 0, W, H], b = inPlace(box, c);
          let cost = -Math.log(s) + 12 * (1 - cross(b, stage) / area(b));
          if (photo) cost += 0.7 * (1 - cross(inPlace([0, 0, pw, ph], c), stage) / (W * H));
          for (const p of people) {
            const q = inPlace(p, c), seen = cross(q, stage) / area(q);
            if (seen > 0 && seen < 0.995) cost += 0.8 + 0.5 * Math.min(seen, 1 - seen);
          }
          places.forEach((place, n) => {
            let more = 0.02 * n;
            if (place) {
              const hidden = cross(place, b) / area(b);
              more += hidden > 0.002 ? 1 + 12 * hidden : 0;
              for (const p of people) {
                const q = inPlace(p, c);
                more += 2.5 * (cross(place, q) / area(q));
                const head = [q[0], q[1], q[2], q[1] + (q[3] - q[1]) * 0.35];
                more += 6 * (cross(place, head) / area(head)); // feet or a wheel may be hidden sooner than a face
              }
            }
            if (!best || cost + more < best.cost) best = { cost: cost + more, x, y, s, place };
          });
        }
      if (s === least) break;
    }
    return best;
  }

  const walks = [...document.querySelectorAll(".walk")].map((el) => {
    const data = JSON.parse(el.dataset.walk), cards = [...el.querySelectorAll(".card")];
    return { el, data, cards, stage: el.querySelector(".stage"), photo: el.querySelector(".photo"), sheet: el.querySelector(".sheet"), n: cards.length + 1, f: 0, drawn: null };
  });
  document.documentElement.classList.add("walking");
  let H = 0, W = 0, step = 0, place = null; // place: which picture and which step the reader is at

  function plan(k) {
    const { people, things = [], views, detail, close = detail, sheet } = k.data, whole = [0, 0, ...PHOTO];
    const cover = Math.max(W / PHOTO[0], H / PHOTO[1]), wide = W / H >= 4 / 3;
    const first = wide
      ? look(union(people), PHOTO, people, null, W, H, cover)
      : { s: W / PHOTO[0], x: 0, y: (H - (PHOTO[1] * W) / PHOTO[0]) * 0.36 };
    // the photograph stays as it is; the title stands at the bottom right, or at the left if it hides clearly less there, faces before all else
    const hides = (place) => {
      const share = ([x, y, x2, y2]) => cross(place, inPlace([x, y, x2, y2], first)) / area(inPlace([x, y, x2, y2], first));
      const faces = people.map(([x, y, x2, y2]) => share([x, y, x2, y + (y2 - y) * 0.35]));
      return 6 * Math.max(...faces) + Math.max(...people.concat(things).map(share));
    };
    fit(k.cards[0]);
    const [atLeft, atRight = atLeft] = corners(k.cards[0], W, H);
    k.cameras = [first, { ...first, place: hides(atRight) > hides(atLeft) + 0.1 ? atLeft : atRight }];
    // the photograph never shrinks for a card, and it keeps its size where the camera can hardly come closer
    views.forEach((box, i) => {
      const at = (limit) => look(box, PHOTO, people, k.cards[1 + i], W, H, limit, first.s), near = at(1.05);
      k.cameras.push(near.s > first.s * 1.08 ? near : at(first.s));
    });
    const [near, full] = k.cards.slice(-2);
    k.cameras.push(look(W < 700 ? close : detail, sheet, [], near, W, H, 0.9), look([0, 0, ...sheet], sheet, [], full, W, H, 0.9));
    k.cards.forEach((card, i) => {
      const [x, y, , y2] = k.cameras[i + 1].place;
      card.style.left = `${x}px`;
      const hangs = y2 > H / 2 && y > H * 0.1 && !card.querySelector("details"); // from the bottom edge
      card.style.top = hangs ? "auto" : `${y}px`;
      card.style.bottom = hangs ? `${H - y2}px` : "auto";
      card.style.maxHeight = hangs ? "" : `${H - y - 8}px`;
    });
    k.el.style.height = `${step * (k.n - 0.5) + H}px`;
  }

  const between = (a, b, t) => {
    const s = Math.exp(mix(Math.log(a.s), Math.log(b.s), t));
    const at = (c, axis, half) => (half - c[axis]) / c.s;
    return { s, x: W / 2 - mix(at(a, "x", W / 2), at(b, "x", W / 2), t) * s, y: H / 2 - mix(at(a, "y", H / 2), at(b, "y", H / 2), t) * s };
  };
  const put = (el, c) => { el.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.s})`; };

  // A notch of a mouse wheel moves the page by a jump, and a few notches make a whole move of the camera. So the camera follows
  // the page with a short delay and covers the way evenly. It stands at k.f, the page at f, both in steps.
  const DELAY = 110; // ms in which it covers two thirds of what is left
  let last = 0;

  // Draw what is on the screen; return whether the camera is still on its way.
  function draw(now = 0) {
    const pass = 1 - Math.exp(-clamp(now - last, 0, 100) / DELAY);
    let moving = false;
    last = now;
    if (walks[0].stage.clientWidth === W) place = null;
    for (const k of walks) {
      const top = k.el.getBoundingClientRect().top;
      if (walks[0].stage.clientWidth === W && top <= 0 && top + k.el.offsetHeight > H) place = { id: k.el.id, f: -top / step };
      const target = clamp(-top / step, 0, k.n - 0.5), away = target - k.f;
      const near = top < 2 * H && top > -k.el.offsetHeight - H;
      if (!near || !now || calm.matches || Math.abs(away) > 1.5 || Math.abs(away) < 0.001) k.f = target;
      else { k.f += away * pass; moving = true; }
      if (!near || k.drawn === k.f) continue;
      const f = k.drawn = k.f, i = Math.min(k.n - 2, Math.floor(f)), raw = clamp((f - i - 0.45) / 0.5, 0, 1);
      const t = calm.matches ? Math.round(raw) : ease(raw), turn = k.n - 3; // from this step to the next the sheet covers the photograph
      put(k.photo, i < turn ? between(k.cameras[i], k.cameras[i + 1], t) : k.cameras[turn]);
      put(k.sheet, i <= turn ? k.cameras[turn + 1] : between(k.cameras[turn + 1], k.cameras[turn + 2], t));
      k.stage.style.setProperty("--sheet", i < turn ? 0 : i === turn ? t : 1);
      k.stage.classList.toggle("on-sheet", i > turn || (i === turn && t > 0.5));
      k.cards.forEach((card, j) => card.classList.toggle("shown", f >= j + (W < 700 && !j ? 0.35 : 0.65) && (f < j + 1.5 || j === k.cards.length - 1)));
    }
    return moving;
  }

  let queued = 0;
  function frame(now) { queued = draw(now) ? requestAnimationFrame(frame) : 0; }

  const go = ({ id, f }) => scrollTo(0, scrollY + document.getElementById(id).getBoundingClientRect().top + f * step);

  function measure() {
    const stage = walks[0].stage;
    const was = place;
    W = stage.clientWidth;
    H = stage.clientHeight;
    step = H * 0.8;
    walks.forEach((k) => { plan(k); k.drawn = null; });
    if (was) go(was); // the reader stays at the same step when the window or the phone turns
    draw();
  }

  // after a reload or "back" the browser restores a position measured before the walk was laid out: do it here instead
  const store = (() => { try { return sessionStorage; } catch { return null; } })(); // a browser may forbid it
  const [visit] = performance.getEntriesByType("navigation");
  const left = visit && visit.type !== "navigate" && JSON.parse(store?.getItem(location.pathname) || "null");
  if (left?.id) place = left;
  addEventListener("pagehide", () => { history.scrollRestoration = "manual"; store?.setItem(location.pathname, JSON.stringify(place || { y: scrollY })); });

  addEventListener("scroll", () => {
    if (queued) return;
    last = performance.now();
    queued = requestAnimationFrame(frame);
  }, { passive: true });
  new ResizeObserver(measure).observe(walks[0].stage);
  document.fonts?.ready.then(() => {
    measure();
    if (left?.y) scrollTo(0, left.y);
    history.scrollRestoration = "auto";
  });
  // a card reached with the keyboard comes into view with its place in the walk
  addEventListener("focusin", (e) => {
    const card = e.target.closest?.(".card");
    if (!card || card.classList.contains("shown")) return;
    const k = walks.find((w) => w.cards.includes(card));
    scrollTo(0, scrollY + k.el.getBoundingClientRect().top + step * (k.cards.indexOf(card) + 1.1));
  });
  // which picture is on the screen
  const dots = [...document.querySelectorAll(".dots a")];
  const seen = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      const dot = dots.find((d) => d.hash === `#${e.target.id}`);
      if (e.isIntersecting) dot.setAttribute("aria-current", "true"); else dot.removeAttribute("aria-current");
    }),
    { rootMargin: "-50% 0px -50% 0px" },
  );
  walks.forEach((k) => seen.observe(k.el));
})();
