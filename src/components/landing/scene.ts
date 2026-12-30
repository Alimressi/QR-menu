// One scroll drives the first screens: the code breaks up, a phone rises, the
// tiles land as a menu, the menu changes its colours, and then it is scrolled.
//
// `at` below is how far the page has been scrolled inside the stage, counted in
// window heights (`unit`). Every moment of the story is a pair of those numbers, so the
// timing can be read, and changed, in one place: `draw`.
//
// Nothing here goes through React. State that changes on every frame would
// re-render the page sixty times a second; this writes styles directly.

import type { QrRows } from "./art";
import { type Tiles, createTiles, paintMenu } from "./tiles";
import { LEVELS_AT, createWall } from "./wall";

/** Where the story ends, in window heights. The stage is this plus one tall. */
const END = 4.75;
/** Seconds from a tap on the code to a finished menu. */
const OPENING = 0.95;
/** A phone or a narrow tablet: text on top, picture underneath. */
const NARROW = 820;

/** Scroll positions where each colour of the menu is fully in view. */
export const LOOKS = { green: 2.1, red: 2.79, light: 3.45 } as const;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out = (t: number) => 1 - Math.pow(1 - t, 3);
/** How far `at` has got from `a` to `b`, eased. */
const span = (at: number, a: number, b: number, ease = inOut) => ease(clamp((at - a) / (b - a)));

/** Shows what is below the line `y`, the way a wipe uncovers a picture. */
const uncover = (y: number, height: number) =>
  y >= height ? "inset(100% 0 0 0)" : y <= 0 ? "none" : `inset(${y}px 0 0 0)`;

export type Scene = {
  /** Call after the words change: the phone is placed under the text. */
  relayout(): void;
  show(look: keyof typeof LOOKS): void;
  /** Scrolls to one page, a company's site or a shop: 0, 1 or 2. */
  zoom(level: number): void;
  /** The code was tapped: it becomes the menu. Resolves when the menu is there. */
  open(x: number, y: number): Promise<void>;
  /** Back to the code, if the menu never came. */
  close(): void;
  destroy(): void;
};

export function createScene(root: HTMLElement, rows: QrRows): Scene {
  const all = (name: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-s="${name}"]`));
  const one = (name: string) => {
    const found = root.querySelector<HTMLElement>(`[data-s="${name}"]`);
    if (!found) throw new Error(`Landing scene: no "${name}"`);
    return found;
  };

  const nav = one("nav");
  const stage = one("stage");
  const ruler = one("ruler");
  const plate = one("plate");
  const codeLink = one("code-link");
  const caption = one("caption");
  const canvas = one("tiles") as HTMLCanvasElement;
  const bezel = one("bezel");
  const flood = one("flood");
  const screen = one("screen-frame");
  const stands = one("stands");
  const words = ["words-0", "words-1", "words-2", "words-3"].map(one);
  const wordsAgain = one("words-2-again");
  const washes = all("wash");
  const screens = all("screen");
  const standCards = Array.from(stands.children) as HTMLElement[];
  const last = screens[3];
  const menuBody = last.querySelector<HTMLElement>('[data-s="menu-body"]');
  const menuTabs = Array.from(last.querySelectorAll<HTMLElement>('[data-s="menu-tabs"]'));
  const menuTotals = Array.from(last.querySelectorAll<HTMLElement>('[data-s="menu-total"]'));
  const swatches = all("swatches").map((group) => Array.from(group.querySelectorAll("button")));
  const how = one("how");
  const sites = one("sites");
  const sitesWords = one("sites-words");
  const levels = Array.from(one("levels").querySelectorAll("button"));
  const trio = one("trio");
  const steps = Array.from(how.querySelectorAll("li"));
  const video = root.querySelector("video");

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gl = still ? null : canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  /** No tiles: the drawn code simply gives way to the phone. */
  const flat = !gl;
  let tiles: Tiles | null = null;

  const gone = new AbortController();
  const observers: IntersectionObserver[] = [];
  let raf = 0;
  const wall = createWall(one("wall") as HTMLCanvasElement, () => wake());

  /* ---------- where everything stands ---------- */

  // Four heights, because a phone's window changes its height while it is being
  // scrolled. In Safari and Chrome only the bars move and the page's own idea of
  // a full window (`ruler`, 100vh) stays put. Browsers inside apps, Instagram's
  // for one, resize the page itself, on the visitor's first flick.
  let width = 0;
  /** One window of scrolling. Fixed at the start, so the story never jumps. */
  let unit = 0;
  /** The pinned picture: the tallest window seen, so no gap opens below it. */
  let height = 0;
  /** What is really visible. The code and the phone fit in it, and ease to it. */
  let room = 0;
  let roomTo = 0;
  let ruled = 0;
  let narrow = false;
  let begun = false;
  const code = { x: 0, y: 0, size: 0 };
  const phone = { x: 0, y: 0, height: 0, k: 1 };
  const stand = { height: 0, k: 1 };
  const looksText = { top: 0, height: 0 };

  function measure() {
    const rule = ruler.offsetHeight;
    const tall = Math.max(rule, innerHeight);
    begun ||= scrollY > 2;

    if (root.clientWidth !== width || !begun || !narrow) {
      width = root.clientWidth;
      narrow = width <= NARROW;
      unit = height = tall;
      room = roomTo = Math.min(rule, innerHeight);
      // Decided once: text that changes size under a scrolling thumb is a jolt.
      root.dataset.room = matchMedia("(max-height: 700px)").matches ? "low" : "tall";
    } else {
      height = Math.max(height, tall);
      if (rule !== ruled) roomTo = Math.min(rule, innerHeight);
    }
    ruled = rule;

    root.style.setProperty("--unit", `${unit}px`);
    root.style.setProperty("--tall", `${height}px`);
    trio.style.setProperty("--k", String(trio.offsetWidth / 1180));

    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    place();
  }

  function place() {
    const low = height < 500;
    const bottom = (e: HTMLElement) => e.offsetTop + e.offsetHeight;

    if (narrow) {
      // Whatever room the words leave is the picture's, so the two never meet.
      const textEnd = bottom(words[0]);
      const free = room - textEnd - 44;
      code.size = clamp((free - 24) / 1.24, 120, Math.min(width * 0.68, 440));
      code.x = width / 2;
      code.y = textEnd + 16 + (free - 16) / 2;

      const top = Math.max(bottom(words[1]), bottom(words[2]), bottom(words[3])) + 18;
      phone.height = Math.min(room - top - 16, width * 1.45, room * 0.7);
      phone.x = width / 2;
      phone.y = room - phone.height / 2 - 16;
    } else {
      code.size = Math.min(height * (low ? 0.48 : 0.56), width * 0.33, 560);
      code.x = width * 0.735;
      code.y = height * (low ? 0.53 : 0.5);

      phone.height = Math.min(height * 0.84, height - (low ? 84 : 120), width * 0.62, 860);
      phone.x = width * 0.735;
      phone.y = Math.max(height * 0.525, (low ? 62 : 80) + phone.height / 2);
    }

    phone.k = phone.height / 876;
    stand.height = narrow ? Math.min(phone.height * 0.6, width * 0.72) : phone.height * 0.66;
    stand.k = stand.height / 640;

    looksText.height = words[2].offsetHeight;
    looksText.top = narrow ? words[2].offsetTop : words[2].offsetTop - looksText.height / 2;

    // The wall of pages: a square under its words, or to the right of them.
    const edge = sitesWords.offsetLeft;
    if (narrow) {
      const top = bottom(sitesWords) + 18;
      const side = Math.min(width - 2 * edge, room - top - 18);
      // On a tall phone the square stops at the edges; share out what is left.
      const spare = room - top - 18 - side;
      const down = Math.min(spare * 0.3, 40);
      sitesWords.style.translate = `0 ${down}px`;
      wall.place(width / 2, top + down + (spare - down) * 0.4 + side / 2, side);
    } else {
      const side = Math.min(room - (low ? 76 : 150), width * 0.47, 860);
      sitesWords.style.translate = "";
      wall.place(width - edge - side / 2, room / 2 + (low ? 22 : 30), side);
    }

    const quiet = (code.size * 3) / 25;
    const side = code.size + 2 * quiet;
    for (const e of [plate, codeLink]) {
      e.style.left = `${code.x - side / 2}px`;
      e.style.top = `${code.y - side / 2}px`;
      e.style.width = e.style.height = `${side}px`;
    }
    const captionWidth = Math.min(width, 520);
    caption.style.left = `${code.x - captionWidth / 2}px`;
    caption.style.width = `${captionWidth}px`;
    caption.style.top = `${code.y + side / 2 + (narrow || low ? 8 : 26)}px`;

    drawn = "";
  }

  /* ---------- one frame ---------- */

  let at = 0;
  let before = 0;
  let intro = still ? 1 : 0;
  let drawn = "";
  const pointer = { x: 0, y: 0, lift: 0 };
  const pointerTo = { x: 0, y: 0, lift: 0 };
  /** How far the code is pushed in under a finger or the mouse button. */
  let press = 0;
  let pressTo = 0;
  /** Set by a tap on the code: it turns into the menu by itself, unscrolled. */
  let opening: { progress: number; tap: [number, number]; full: boolean; landed(): void } | null = null;

  const fade = (e: HTMLElement, opacity: number, dy = 0) => {
    e.style.opacity = String(opacity);
    e.style.visibility = opacity < 0.01 ? "hidden" : "visible";
    e.style.setProperty("--dy", `${dy}px`);
  };

  function draw() {
    const opened = opening?.progress ?? 0;
    // On a phone the menu fills the window; elsewhere it lands in the phone.
    const full = opening?.full ?? false;
    const t = mix(clamp((at - 0.04) / 1.06), 1, opened);

    // Three colours climb the page one after another.
    const edges = [
      height * (1 - span(at, 1.5, 1.92)),
      height * (1 - span(at, 2.26, 2.62)),
      height * (1 - span(at, 2.96, 3.32)),
    ];
    washes.forEach((wash, i) => {
      wash.style.clipPath = uncover(edges[i], height);
    });

    // The phone rises, then steps aside while the stand is next to it.
    const k = phone.k;
    const aside = span(at, 1.5, 1.98) * (1 - span(at, 3.62, 4));
    const px = mix(phone.x, narrow ? Math.max(width * 0.36, 208 * k + 12) : width * 0.655, aside);
    const left = px - 208.5 * k;
    const top = phone.y - 438 * k;
    const rise = Math.max(span(at, 0.2, 0.64, out), full ? 0 : span(opened, 0.05, 0.75, out));
    const shown = flat ? span(at, 0.3, 0.56) : rise;

    bezel.style.transform = `translate(${left}px, ${top + (flat ? 0 : (1 - rise) * (height - top + 40))}px) scale(${k})`;
    bezel.style.visibility = shown > 0 ? "visible" : "hidden";
    bezel.style.opacity = screen.style.opacity = flat ? String(shown) : "1";

    const landed = flat ? shown > 0 : t >= 1;
    screen.style.visibility = landed && !full ? "visible" : "hidden";
    screen.style.transform = `translate(${left + 12 * k}px, ${top + 12 * k}px) scale(${k})`;
    edges.forEach((edge, i) => {
      screens[i + 1].style.clipPath = uncover(clamp((edge - top - 12 * k) / k, 0, 852), 852);
    });

    // The table stand, in the colours of the menu beside it.
    const sk = stand.k;
    const standIn = span(at, 1.66, 2.12, out) * (1 - span(at, 3.6, 3.94));
    const sx = narrow ? width - 14 - 216 * sk : Math.min(width * 0.875, width - 230 * sk);
    const sy = top + 876 * k - stand.height * 0.99;
    stands.style.visibility = standIn > 0 ? "visible" : "hidden";
    stands.style.transform = `translate(${sx - 216 * sk}px, ${sy + (1 - standIn) * (height - sy + 40)}px) scale(${sk})`;
    [edges[1], edges[2]].forEach((edge, i) => {
      standCards[i + 1].style.clipPath = uncover((edge - sy + 40 * sk) / sk, 720);
    });

    // The words of each part.
    const d = narrow ? 18 : 34;
    const leave = Math.max(narrow ? span(at, 0.08, 0.34) : span(at, 0.2, 0.5), full ? span(opened, 0, 0.4) : 0);
    fade(words[0], 1 - leave, -leave * d);

    const in1 = narrow ? span(at, 0.66, 0.92, out) : span(at, 0.56, 0.84, out);
    const out1 = span(at, 1.34, 1.52);
    fade(words[1], in1 * (1 - out1), (1 - in1) * d - out1 * d);

    // White on the coloured pages and dark on the light one: two copies of the
    // same words, and the edge of the light page cuts between them.
    const in2 = span(at, 1.82, 2.04, out);
    const out2 = span(at, 3.58, 3.76);
    const cut = clamp(edges[2] - looksText.top, -60, looksText.height + 60);
    for (const e of [words[2], wordsAgain]) fade(e, in2 * (1 - out2), (1 - in2) * d - out2 * d);
    words[2].style.clipPath = `inset(-60px -60px ${looksText.height - cut}px -60px)`;
    wordsAgain.style.clipPath = `inset(${cut}px -60px -60px -60px)`;

    const in3 = span(at, 3.84, 4.06, out);
    fade(words[3], in3, (1 - in3) * d);

    // The white card under the code.
    const settle = out(intro);
    fade(caption, opening ? 1 : (1 - span(at, 0.04, 0.2)) * settle);
    codeLink.style.display = at < 0.1 ? "" : "none";
    const flatten = 1 - span(at, 0, 0.25);
    const tilt: [number, number] = [
      (pointer.y * -0.16 + (1 - settle) * 0.9) * flatten,
      (pointer.x * 0.2 - (narrow ? 0 : 0.16) - (1 - settle) * 0.7) * flatten,
    ];
    const pushed = 1 - 0.05 * press;
    plate.style.opacity = String((1 - span(at, 0.05, 0.3)) * (1 - span(opened, 0, 0.35)) * clamp(intro * 3));
    plate.style.visibility = at > 0.32 ? "hidden" : "visible";
    plate.style.transform = `perspective(1400px) rotateX(${tilt[0]}rad) rotateY(${tilt[1]}rad) scale(${pushed})`;
    flood.style.opacity = String(full ? span(opened, 0.45, 1) : 0);

    // The guest scrolls the menu and adds two dishes.
    const scrolled = 1560 * span(at, 3.92, 4.6);
    if (menuBody) menuBody.style.transform = `translateY(${-scrolled}px)`;
    const tab = scrolled < 221 ? -1 : scrolled < 560 ? 0 : scrolled < 1230 ? 1 : 2;
    menuTabs.forEach((e, i) => {
      e.hidden = i !== tab;
    });
    const total = at < 4.42 ? 0 : at < 4.54 ? 1 : 2;
    menuTotals.forEach((e, i) => {
      e.hidden = i !== total;
    });

    nav.classList.toggle("inv", edges[0] < 36 && edges[2] > 36);
    nav.classList.toggle("past", at > 0.3);
    const look = at < 2.44 ? 0 : at < 3.14 ? 1 : 2;
    for (const group of swatches) group.forEach((b, i) => b.setAttribute("aria-pressed", String(i === look)));

    if (!tiles) return;
    const flying = at < 1.4 && !(landed && at > 1.2);
    canvas.style.visibility = flying ? "visible" : "hidden";
    if (!flying) return;
    canvas.style.opacity = String(clamp(intro * 3));
    const wide = width / 393;
    tiles.draw({
      width,
      height,
      tilt,
      code: [code.x, code.y, (code.size / 25) * pushed],
      mouse: [(pointer.x + 0.5) * width, (pointer.y + 0.5) * height, pointer.lift * (1 - span(at, 0, 0.2))],
      tap: opening ? [...opening.tap, 1] : [0, 0, 0],
      // Filling the window, the picture's own clock and battery go above it.
      screen: full ? [0, -50 * wide, 393 * wide, 852 * wide] : [left + 12 * k, top + 12 * k, 393 * k, 852 * k],
      t,
    });
    // Only once a frame is really on the canvas does the drawn code step aside.
    root.dataset.tiles = "on";
  }

  const onScreen = new Set<Element>();

  function frame(now: number) {
    const dt = Math.min(0.05, (now - before) / 1000 || 0.016);
    before = now;

    const box = stage.getBoundingClientRect();
    const target = opening ? at : clamp(-box.top / unit, 0, END);
    at = still ? target : at + (target - at) * (1 - Math.exp(-dt * 11));
    if (Math.abs(target - at) < 0.0004) at = target;

    const follow = 1 - Math.exp(-dt * 7);
    pointer.x += (pointerTo.x - pointer.x) * follow;
    pointer.y += (pointerTo.y - pointer.y) * follow;
    pointer.lift += (pointerTo.lift - pointer.lift) * follow;
    press += (pressTo - press) * (1 - Math.exp(-dt * 26));
    intro = clamp(intro + dt / 1.3);

    if (room !== roomTo) {
      room = still || Math.abs(roomTo - room) < 0.5 ? roomTo : mix(room, roomTo, 1 - Math.exp(-dt * 9));
      place();
    }

    if (opening && opening.progress < 1) {
      opening.progress = clamp(opening.progress + dt / OPENING);
      if (opening.progress === 1) opening.landed();
    }

    if (box.bottom > -50) {
      const key = [at, pointer.x, pointer.y, pointer.lift, press, intro, opening?.progress ?? 0].map((v) => v.toFixed(4)).join();
      if (key !== drawn) {
        drawn = key;
        draw();
      }
    }

    // The three steps fill with ink as they come up the page.
    if (onScreen.has(how)) {
      for (const step of steps) {
        const filled = still ? 1 : clamp((innerHeight * 0.92 - step.getBoundingClientRect().top) / (innerHeight * 0.42));
        step.style.setProperty("--f", filled.toFixed(3));
      }
    }

    if (onScreen.has(sites)) {
      const level = wall.draw(-sites.getBoundingClientRect().top / unit, still ? 1 : dt);
      levels.forEach((e, i) => e.setAttribute("aria-pressed", String(i === level)));
    }

    raf = onScreen.size ? requestAnimationFrame(frame) : 0;
  }

  const wake = () => {
    if (raf || gone.signal.aborted) return;
    before = performance.now();
    raf = requestAnimationFrame(frame);
  };

  /* ---------- the tiles arrive when their picture has loaded ---------- */

  async function startTiles() {
    if (!gl) return;

    try {
      const menu = await paintMenu(screens[0].querySelector("svg"));
      if (gone.signal.aborted || gl.isContextLost()) return;
      tiles = createTiles(gl, rows, menu);
      drawn = "";
      wake();
    } catch {
      // The drawn code stays, and the phone still rises. Nothing to tell anyone.
    }
  }

  /* ---------- start ---------- */

  const observe = (callback: IntersectionObserverCallback, options: IntersectionObserverInit, ...targets: Element[]) => {
    const observer = new IntersectionObserver(callback, options);
    targets.forEach((e) => observer.observe(e));
    observers.push(observer);
  };
  /** A fast flick can put "far" and "near" in one call: only the last is true. */
  const observeOne = (target: Element, rootMargin: string, callback: (inView: boolean) => void) =>
    observe((entries) => callback(entries[entries.length - 1].isIntersecting), { rootMargin }, target);

  document.documentElement.classList.add("lp-root");
  if (flat) root.dataset.flat = "on";
  measure();
  root.dataset.ready = "on";
  void startTiles();
  void document.fonts.ready.then(() => {
    if (gone.signal.aborted) return;
    measure();
    wake();
  });

  observe(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (isIntersecting) {
          onScreen.add(target);
        } else {
          onScreen.delete(target);
          // Jumping past the stage skips its last frames; leave the bar right.
          if (target === stage && boundingClientRect.top < 0) {
            nav.classList.remove("inv");
            nav.classList.add("past");
          }
        }
        drawn = "";
      }
      if (onScreen.size) wake();
    },
    { rootMargin: "60px" },
    stage,
    how,
    sites,
  );

  // The pictures are needed only by those who scroll this far.
  observeOne(sites, "150% 0px", (inView) => {
    if (inView) wall.load();
  });

  observeOne(stage, "-72px 0px 0px 0px", (inView) => nav.classList.toggle("solid", !inView));

  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("on");
        reveal.unobserve(entry.target);
      }
    },
    { threshold: 0.12 },
  );
  root.querySelectorAll(".rv").forEach((e) => reveal.observe(e));
  observers.push(reveal);

  // Safari plays a clip only from a server that can send it in pieces, and this
  // one always sends the whole file. So the page fetches it and plays its copy.
  let videoInView = false;
  let clip = { source: "", url: "" };

  const dropClip = () => {
    if (clip.url) URL.revokeObjectURL(clip.url);
    clip = { source: "", url: "" };
  };

  async function playVideo() {
    if (!video) return;

    const source = video.dataset.src ?? "";
    if (clip.source !== source) {
      dropClip();
      // Back to the poster, which is already in the new language.
      video.removeAttribute("src");
      video.load();
    }
    if (!videoInView || still) {
      video.pause();
      return;
    }

    try {
      if (!clip.source) {
        clip.source = source;
        const response = await fetch(source, { signal: gone.signal });
        if (!response.ok) throw new Error(`Clip: ${response.status}`);
        const url = URL.createObjectURL(await response.blob());
        if (clip.source !== source || gone.signal.aborted) {
          URL.revokeObjectURL(url);
          return;
        }
        clip.url = url;
        video.src = url;
      }
      if (clip.url && videoInView) await video.play();
    } catch {
      // Not loaded, or the phone is saving power: the poster stays.
      if (!clip.url && clip.source === source) clip.source = "";
    }
  }
  if (video) {
    observeOne(video, "0px", (inView) => {
      videoInView = inView;
      void playVideo();
    });
  }

  // Both: an app's browser may resize the page without telling the window.
  const resized = () => {
    if (root.clientWidth === width && ruler.offsetHeight === ruled && (narrow || innerHeight === room)) return;
    measure();
    wake();
  };
  addEventListener("resize", resized, { signal: gone.signal });
  const rulerWatch = new ResizeObserver(resized);
  rulerWatch.observe(ruler);

  const hovers = matchMedia("(hover: hover)").matches;
  const pointAt = (event: PointerEvent, lift: number) => {
    pointerTo.x = event.clientX / innerWidth - 0.5;
    pointerTo.y = event.clientY / innerHeight - 0.5;
    pointerTo.lift = lift;
  };
  const release = () => {
    pressTo = 0;
    pointerTo.lift = hovers ? 1 : 0;
    if (!hovers) pointerTo.x = pointerTo.y = 0;
  };

  // The code gives way under the finger before anything else happens.
  codeLink.addEventListener(
    "pointerdown",
    (event) => {
      pressTo = 1;
      if (!hovers) {
        pointer.x = event.clientX / innerWidth - 0.5;
        pointer.y = event.clientY / innerHeight - 0.5;
      }
      pointAt(event, -2);
      wake();
    },
    { signal: gone.signal },
  );
  for (const type of ["pointerup", "pointercancel"]) addEventListener(type, release, { signal: gone.signal });

  if (hovers) {
    addEventListener(
      "pointermove",
      (event) => pointAt(event, pressTo ? -2 : 1),
      { passive: true, signal: gone.signal },
    );
    document.documentElement.addEventListener(
      "pointerleave",
      () => {
        pointerTo.x = pointerTo.y = pointerTo.lift = 0;
      },
      { signal: gone.signal },
    );
  }

  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      tiles = null;
      delete root.dataset.tiles;
    },
    { signal: gone.signal },
  );
  canvas.addEventListener("webglcontextrestored", () => void startTiles(), { signal: gone.signal });

  return {
    relayout() {
      measure();
      wall.relabel();
      wake();
      // Each language has its own clip, and a new source starts out paused.
      void playVideo();
    },
    show(look) {
      scrollTo({
        top: stage.getBoundingClientRect().top + scrollY + LOOKS[look] * unit,
        behavior: still ? "auto" : "smooth",
      });
    },
    zoom(level) {
      scrollTo({
        top: sites.getBoundingClientRect().top + scrollY + LEVELS_AT[level] * unit,
        behavior: still ? "auto" : "smooth",
      });
    },
    open(x, y) {
      release();
      if (!tiles || still) return Promise.resolve();

      const side = code.size / 25;
      const near = (v: number) => clamp(v / side, -13, 13);
      const box = stage.getBoundingClientRect();

      return new Promise((landed) => {
        opening = { progress: 0, tap: [near(x - code.x), near(y - box.top - code.y)], full: width < 600, landed };
        root.dataset.opening = opening.full ? "full" : "phone";
        wake();
      });
    },
    close() {
      opening = null;
      delete root.dataset.opening;
      drawn = "";
      wake();
    },
    destroy() {
      gone.abort();
      rulerWatch.disconnect();
      cancelAnimationFrame(raf);
      raf = 0;
      observers.forEach((observer) => observer.disconnect());
      dropClip();
      document.documentElement.classList.remove("lp-root");
    },
  };
}
