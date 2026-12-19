import type { Rect } from 'sceneweaver/view/layout';
import { artwork, bannerArt, spriteArt } from './artwork.ts';
import subjects from './subjects.json' with { type: 'json' };

// Source pixels: image width and height, then left, top, right and bottom of the subject.
const pictures: Record<string, number[]> = subjects;

type Zone = [number, number, number, number];

export const bannerTop = (reading: number) => reading - Math.min(74, reading * .18);

// Each obstacle leaves up to four rectangles that can contain the entire subject.
function clearZones(zone: Zone, panels: Rect[]): Zone[] {
  const [panel, ...rest] = panels;
  if (!panel) return [zone];
  const [l, t, r, b] = zone;
  const sides: Zone[] = [
    [l, t, Math.min(r, panel.x - 1), b],
    [Math.max(l, panel.x + panel.width + 1), t, r, b],
    [l, t, r, Math.min(b, panel.y - 1)],
    [l, Math.max(t, panel.y + panel.height + 1), r, b],
  ];
  return sides.filter(([x, y, right, bottom]) => right > x && bottom > y)
    .flatMap(side => clearZones(side, rest));
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(x, lo));

// Moving the photo must cover both frame edges and keep the subject inside the safe interval.
function axis(span: number, length: number, from: number, to: number, start: number, end: number, aim: number) {
  return clamp(aim - (from + to) / 2, Math.max(span - length, start - from), Math.min(0, end - to));
}

// The tallest phone picture sets the common crop preference while the browser bar moves.
export const portraitAspect = 1.3;

const scaleLimit = (space: number, extent: number) => extent > 0 ? space / extent : Infinity;

export function framing(frame: Rect, reading: number, log: number, panels: { hero: Rect; foe: Rect; impact: Rect; playerHit: Rect }, fullWidth = frame.width, referenceBottom = panels.foe.y + panels.foe.height, range?: { short: number; tall: number }) {
  return (source: string): Rect | undefined => {
    const bounds = pictures[source];
    if (!bounds || bounds.length !== 6) return;
    const [w, h, l, t, r, b] = bounds as [number, number, number, number, number, number];
    const art = artwork[source];
    const credits = source === 'assets/bg/THANKS.png';
    const W = credits ? fullWidth : frame.width;
    const V = credits ? frame.height : art?.fighter ? Math.max(reading, log) : reading;
    const limit = Math.min(bannerArt.has(source) ? bannerTop(reading) : V, art?.fighter ? Math.min(reading, log) : V);
    const obstacles = art?.fighter ? [panels.hero, panels.foe, panels.impact, panels.playerHit] : [];
    if (spriteArt.has(source)) obstacles.push({ x: W * .82, y: 0, width: W * .18, height: reading * .35 });
    const zones = clearZones([1, 1, W - 1, limit - 1], obstacles);
    const maxScale = portraitAspect * W / h;
    const fitGroup = art?.group && frame.height > W && (r - l) * maxScale > W;
    // Use the uncompressed panel to keep the crop on the same side as the browser bar moves.
    const preferMiddle = !art?.fighter || t * maxScale >= referenceBottom;
    const cover = Math.max(W / w, V / h);
    // Aim for one crop that fills the taller frame and keeps the subject above either set of choices.
    const shared = range && !art?.fighter && !art?.group && !spriteArt.has(source) && !credits
      ? { tall: range.tall, short: bannerArt.has(source) ? bannerTop(range.short) : range.short } : undefined;
    const ideal = shared ? clamp(frame.height / h, shared.tall / h,
      (shared.short - 2) / (b - t)) : Math.max(cover, frame.height / h);
    let best: Rect | undefined, cost = Infinity, fit = 0;
    for (const [left, top, right, bottom] of zones) {
      // The image outside the subject must extend past each reserved edge.
      const min = Math.max(cover, left / l, top / t, (W - right) / (w - r), (V - bottom) / (h - b));
      const max = Math.min((right - left) / (r - l), (bottom - top) / (b - t));
      if (min <= max && !fitGroup) {
        // Preserve the top of a fighter's head by using the full height above the lower panel.
        const scale = clamp(art?.fighter ? Math.min(ideal, bottom / b) : ideal, min, max);
        const width = w * scale, height = h * scale;
        const x = axis(W, width, l * scale, r * scale, left, right, W / 2);
        const focus = (t + b) * scale / 2;
        const aim = shared ? focus + axis(shared.tall, height, t * scale, b * scale, top, shared.short - 1, shared.tall * .42)
          : art?.fighter ? focus : V * .42;
        const y = axis(V, height, t * scale, b * scale, top, bottom, aim);
        const preferred = left <= 1 && (right >= W - 1) === preferMiddle;
        const score = (preferred ? 0 : frame.height) + Math.abs(ideal - scale) * h + Math.abs(x + (l + r) * scale / 2 - W / 2) * .1;
        if (score < cost) { best = { x, y, width, height }; cost = score; }
      } else if (art?.group) {
        const scale = Math.min(W / w, V / h,
          scaleLimit(W / 2 - left, w / 2 - l), scaleLimit(right - W / 2, r - w / 2),
          scaleLimit(V / 2 - top, h / 2 - t), scaleLimit(bottom - V / 2, b - h / 2));
        const tolerance = 8 * Number.EPSILON * Math.max(W, V);
        if (W / 2 + (l - w / 2) * scale >= left - tolerance && W / 2 + (r - w / 2) * scale <= right + tolerance &&
            V / 2 + (t - h / 2) * scale >= top - tolerance && V / 2 + (b - h / 2) * scale <= bottom + tolerance)
          fit = Math.max(fit, scale);
      }
    }
    if (best || !fit) return best;
    const width = w * fit, height = h * fit;
    return { x: (W - width) / 2, y: (V - height) / 2, width, height };
  };
}
