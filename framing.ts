import type { Rect } from 'sceneweaver/view/layout';
import { artwork, bannerArt, spriteArt } from './artwork.ts';
import subjects from './subjects.json';

// Source pixels: image width and height, then left, top, right and bottom of the subject.
const pictures: Record<string, number[]> = subjects;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(x, lo));

function axis(span: number, length: number, from: number, to: number, start: number, end: number, aim: number) {
  const lower = start - from, upper = end - to;
  const offset = aim - (from + to) / 2;
  // Prefer edge-to-edge art. Keep the subject inside the safe interval even if it requires a matte.
  return clamp(clamp(offset, Math.min(0, span - length), Math.max(0, span - length)), lower, upper);
}

export const bannerTop = (reading: number) => reading * .65;

function compose(frame: Rect, visible: number, portrait: boolean, panels?: { hero: Rect; foe: Rect }, reserve = 0) {
  const { width: W, height: H } = frame;
  const zones: [number, number, number, number][] = [[6, 6, W - 6 - reserve, visible - 6]];
  if (panels) {
    const { hero, foe } = panels;
    zones.length = 0;
    const top = foe.y + foe.height + 5;
    const bottom = Math.min(visible - 4, hero.y - 5);
    const left = hero.x + hero.width + 5;
    const right = foe.x - 5;
    if (bottom > top) zones.push([6, top, W - 6, bottom]);
    if (bottom > 6) zones.push([6, 6, right, bottom]);
    if (left < right) zones.push([left, 6, right, visible - 4]);
    if (top < visible - 4) zones.push([left, top, W - 6, visible - 4]);
  }
  return (source: string): Rect | undefined => {
    const bounds = pictures[source];
    if (!bounds || bounds.length !== 6) return;
    const [w, h, l, t, r, b] = bounds as [number, number, number, number, number, number];
    const cover = Math.max(W / w, H / h);
    const dx = (W - w * cover) / 2, dy = (H - h * cover) / 2;
    let best: Rect | undefined, cost = Infinity;
    for (const [left, top, right, bottom] of zones) {
      if (!portrait && dx + l * cover >= left && dx + r * cover <= right &&
        dy + t * cover >= top && dy + b * cover <= bottom) return;
      const scale = Math.min(cover, (right - left) / (r - l), (bottom - top) / (b - t));
      const width = w * scale, height = h * scale;
      const x = axis(W, width, l * scale, r * scale, left, right, W / 2);
      const y = axis(visible, height, t * scale, b * scale, top, bottom, visible * .39);
      const margin = Math.max(0, x) + Math.max(0, y) + Math.max(0, W - width - x) + Math.max(0, visible - height - y);
      const score = margin + (cover - scale) * h * .12 + Math.abs(x + (l + r) * scale / 2 - W / 2) * .1;
      if (score < cost) { cost = score; best = { x, y, width, height }; }
    }
    return best;
  };
}

export function framing(frame: Rect, reading: number, log: number, portrait: boolean, panels: { hero: Rect; foe: Rect }) {
  const story = compose(frame, reading, portrait);
  const combat = compose(frame, Math.min(reading, log), portrait, panels);
  const ending = compose(frame, bannerTop(reading), portrait);
  const withSprite = compose(frame, bannerTop(reading), portrait, undefined, frame.width * .32);
  const opponent = compose(frame, Math.min(bannerTop(reading), log), portrait, panels);
  return (source: string) => {
    if (spriteArt.has(source)) return withSprite(source);
    const title = bannerArt.has(source);
    if (artwork[source]?.fighter) return (title ? opponent : combat)(source);
    return (title ? ending : story)(source);
  };
}
