import type { LayoutProvider, Rect } from 'sceneweaver/view/layout';

// Use the same subpixel grid for both edges of a centred frame.
const snap = (px: number) => Math.round(px * 32) / 32;
const rect = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });
const ink = '#0a0a0a';
const white = '#fff';
function label(box: Rect, sizePx: number, color = white, weight = 700, tracking = 0) {
  return { ...box, typeScale: 1, paddingX: 0, paddingY: 0, lines: 1, align: 'center' as const,
    type: { family: 'Courier Prime', weight, sizePx, color, uppercase: true, tracking } };
}

function panels(p: boolean, W: number, H: number) {
  const edge = p ? 8 : 12;
  const width = p ? (W - 25.6) / 2 : 256;
  const x = p ? 9.6 : 8;
  const inner = width - 2 * (x + 2);
  const number = p ? 40 : 40.8;
  const row = p ? 25.6 : 27.2;
  const top = p ? 28.8 : 24.3;
  const size = p ? 12 : 13.6;
  const line = p ? 10 : 15;
  const amount = () => ({ ...label(rect(inner - number, p ? 4.9 : 4.4, number, line), p ? 8.8 : size), align: 'end' as const });
  const unit = () => ({ ...label(rect(0, 3.2, p ? 24 : 16.4, line + 1), p ? 9.6 : size, '#d0d0d0'), align: 'start' as const });
  const ac = p ? 43.7 : 57.1;
  return {
    hero: label(rect(edge, H - (p ? 329.5 : 325), width, p ? 91.9 : 87.4), size),
    foe: label(rect(W - edge - width, edge, width, p ? 66.3 : 60.2), size),
    stats: {
      name: { ...label(rect(0, p ? 1.2 : 1.4, inner, size), size), align: 'start' as const },
      heroHP: amount(), heroMP: amount(), foeHP: amount(),
    },
    gauges: {
      header: label(rect(x, p ? 8 : 4.8, inner, size * 1.2), size),
      health: label(rect(x, top, inner, p ? 20.8 : 24.8), size),
      mana: label(rect(x, top + row, inner, p ? 20.8 : 24.8), size),
      ac: label(rect(inner - ac, p ? 2 : 1.4, ac, p ? 10.4 : size), p ? 10.4 : size, white, 400),
      hpLabel: unit(), mpLabel: unit() },
  };
}

export const classic: LayoutProvider = (base, { width: w, height: h }, theme, style, lines, count) => {
  if (theme !== 'manga' || style !== 'dnd') return base;
  const p = base.orientation === 'portrait';
  const border = p ? 3 : 4;
  const width = p ? .95 * w - 20 : Math.min(.95 * w - 40, h * 4 / 3);
  const height = p ? Math.min(width * 16 / 9, h * .8) : width * 9 / 16;
  const wrapper = height + (p ? 93 + h * .05 : 84);
  const frame = rect(snap((w - width) / 2) + border, snap((h - wrapper) / 2) + (p ? 83 : 64) + border,
    width - 2 * border, height - 2 * border);
  const { width: W, height: H } = frame;
  const font = W * 1.18 * (p ? .03 : .013);
  const menu = W * 1.18 * .011;
  const header = p ? w * .045 + 8 : Math.max(32, Math.round(menu * 1.13) + 10 + menu * .4);
  const rows = lines ?? 3;
  const box = font * (1 + rows * 1.5) + 4;
  const y = H - (p ? 140 : 76) - box;
  const story = { ...rect(10, y, W - 20, box), paddingX: 18, paddingY: 2 + font * .5, lines: rows,
    align: 'start' as const, type: { family: 'UprightSerif', weight: 400, color: ink, sizePx: font } };
  const button = p ? w * .035 : W * 1.18 * .012;
  const buttonH = Math.round(button * 1.12) + 26;
  const actionY = H - (p ? 128 : 64);
  const columns = count === 1 || (p && count <= 2) ? 1 : 2;
  const choiceRows = Math.max(1, Math.ceil(count / columns));
  const choiceH = Math.min(p ? 48 : buttonH, (p ? 112 : 64) / choiceRows - 8);
  const choiceW = (W - 8) / columns - 8;
  const choiceY = H - (p ? 72 : 36) - (choiceRows * (choiceH + 8) - 8) / 2;
  const choices = base.choices.slice(0, count).map((_, i) => ({
    ...label(rect(8 + i % columns * (choiceW + 8), choiceY + Math.floor(i / columns) * (choiceH + 8),
      choiceW, choiceH), Math.min(choiceH - 6, p ? 16 : button), ink, 700, .05), paddingX: 6,
  }));
  const artY = H * (p ? .05 : .04);
  const artH = H * (p ? .55 : .56);
  const sprite = Math.min(artH, W * .7, 400);
  const logFont = p ? 17.6 : Math.min(w * .016, 25.6);
  const logH = p ? 126.72 : logFont * 4.4;
  const logY = H - logH - (p ? 113.4 : 137.4);
  const rowH = logFont * (p ? 1.6 : 1.8);
  const log = base.log.map((_, i) => ({ ...label(rect(12 + .8 * logFont, logY + 11 + .4 * logFont + i * rowH,
    W - 24 - 1.6 * logFont, rowH), logFont, white, 400), align: 'start' as const }));
  for (const slot of log) slot.type.uppercase = false;
  const commandW = W / 2 - (p ? 24 : 20);
  const commandH = p ? 36 : 48;
  const controls = base.controls.map((_, i) => ({
    ...label(rect((p ? 20 : 16) + i % 2 * (commandW + 8), H - (p ? 88 : 116) + (i < 4 ? Math.floor(i / 2) : -1) * (commandH + 8),
      commandW, commandH), p ? 12 : 19.2, white, 700, .05), paddingX: 6,
  }));
  const { gauges, ...stats } = panels(p, W, H);
  return {
    ...base, ...stats, story, choices, controls, log, panels: { ...base.panels, battle: { controls, log } },
    spriteBox: { width: sprite / 2, height: sprite }, spriteAnchor: { x: W / 2, y: artH },
    viewport: {
      skin: 'classic', frame, preferSentences: false, quietBattleStart: true, hiddenCommands: ['summon'], gauges,
      variables: { border, header, menu, button, 'button-h': buttonH, 'header-y': y - header,
        'reset-x': p ? 12 : w - 56, 'reset-y': p ? 10 : h - 56,
        'art-y': artY, 'art-h': artH },
      parts: {
        picture: rect(frame.x - border, frame.y - border, width, height),
        reading: rect(0, y - header - 4, W, H - y + header + 4),
        actions: rect(0, actionY, W, p ? 120 : 64),
        combat: rect(0, logY, W, H - logY),
      },
      controls: p ? { normal: 'Play', auto: 'Auto', skip: 'Skip', advance: 'TAP TO CONTINUE' }
        : { normal: '▶', auto: '▶|', skip: '▶▶|', advance: 'CONTINUE' },
    },
  };
};
