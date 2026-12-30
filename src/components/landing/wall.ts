// One page, then other businesses around it, then a shop.
//
// The pictures are a sheet of 3 x 3 sites with this very site in the middle. The
// scroll pulls the camera back until all nine are seen, then takes it down into
// the shop in the corner. The first and the last fill the frame, so those two
// also have a picture of their own in full size.
//
// A canvas, because one drawImage moves the whole sheet at once; nine images
// growing three times over would each need a layer in the phone's memory.

/** Scroll positions, in window heights, where the camera stands still. */
export const LEVELS_AT = [0, 1.2, 2.3] as const;

/** A site's share of its cell, and the roundness of its corners. In the sheet
    they are drawn with the same two numbers. */
const PAGE = 0.95;
const CORNER = 0.045;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

type Pictures = { sheet: HTMLImageElement; site: HTMLImageElement; shop: HTMLImageElement };

export type Wall = {
  /** Centre and side, in the pinned window. */
  place(x: number, y: number, side: number): void;
  load(): void;
  /** The page's language changed, and the pictures with it. */
  relabel(): void;
  /** `scrolled` in window heights, `dt` in seconds. Returns the step shown,
      0 to 2, with the way between two of them. */
  draw(scrolled: number, dt: number): number;
};

export function createWall(canvas: HTMLCanvasElement, changed: () => void): Wall {
  const c = canvas.getContext("2d");
  let pictures: Pictures | null = null;
  let wanted = "";
  let side = 0;
  let at = -1;
  let drawn = "";

  const picture = (name: string, lang: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = `/landing/${name}-${lang}.webp`;
    });

  const load = () => {
    const lang = canvas.dataset.lang ?? "az";
    if (wanted === lang) return;
    wanted = lang;
    Promise.all([picture("sites", lang), picture("site", lang), picture("shop", lang)]).then(
      ([sheet, site, shop]) => {
        if (wanted !== lang) return;
        pictures = { sheet, site, shop };
        drawn = "";
        changed();
      },
      () => {
        // The words stand on their own; the next visit tries again.
        if (wanted === lang) wanted = "";
      },
    );
  };

  return {
    place(x, y, size) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const pixels = Math.max(1, Math.round(size * dpr));
      side = size;
      canvas.style.left = `${x - size / 2}px`;
      canvas.style.top = `${y - size / 2}px`;
      canvas.style.width = canvas.style.height = `${size}px`;
      if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
      drawn = "";
    },
    load,
    relabel() {
      if (wanted) load();
    },
    draw(scrolled, dt) {
      const target = Math.min(2.35, Math.max(0, scrolled));
      at = at < 0 || Math.abs(target - at) < 0.0004 ? target : at + (target - at) * (1 - Math.exp(-dt * 11));

      // Each of the three stands still for a while: there is a name to read.
      const step = smooth(clamp((at - 0.3) / 0.7)) + smooth(clamp((at - 1.4) / 0.7));
      const key = step.toFixed(4);
      if (!c || !pictures || side < 1 || key === drawn) return step;
      drawn = key;

      // How many sites fit across. Powers, so the pace feels even.
      const across = 3 ** (1 - Math.abs(step - 1));
      const full = canvas.width;
      const cell = full / across;
      const page = cell * PAGE;
      // Going down, the frame keeps to the corner of the sheet: never past its edge.
      const away = step > 1 ? (3 - across) / 2 : 0;
      const middle = full / 2 - away * cell;

      const whole = (image: HTMLImageElement, x: number) => {
        c.save();
        c.beginPath();
        if (typeof c.roundRect === "function") c.roundRect(x - page / 2, x - page / 2, page, page, cell * CORNER);
        else c.rect(x - page / 2, x - page / 2, page, page);
        c.clip();
        c.drawImage(image, x - page / 2, x - page / 2, page, page);
        c.restore();
      };

      canvas.style.borderRadius = `${(side / across) * CORNER}px`;
      c.clearRect(0, 0, full, full);
      c.imageSmoothingQuality = "high";
      if (across > 1.001) c.drawImage(pictures.sheet, middle - cell * 1.5, middle - cell * 1.5, cell * 3, cell * 3);
      whole(pictures.site, middle);
      whole(pictures.shop, middle + cell);

      return step;
    },
  };
}
