import { bannerTop, framing, portraitAspect } from './framing.ts';
import content from './content.json' with { type: 'json' };
import { itemIcons } from './item-icons.ts';
import type { LayoutProvider, Measure, Rect } from 'sceneweaver/view/layout';

// Use the same subpixel grid for both edges of a centred frame.
const snap = (px: number) => Math.round(px * 32) / 32;
const rect = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });
const ink = '#0a0a0a';
const white = '#fff';
function label(box: Rect, sizePx: number, color = white, weight = 700, tracking = 0) {
  return { ...box, typeScale: 1, paddingX: 0, paddingY: 0, lines: 1, align: 'center' as const,
    type: { family: 'Courier Prime', weight, sizePx, color, uppercase: true, tracking } };
}

function panels(p: boolean, W: number, H: number, bottom: number) {
  const narrow = !p && H < 400;
  const edge = narrow ? 4 : p ? 8 : 12;
  const width = narrow ? Math.max(120, W * .31) : p ? (W - 25.6) / 2 : Math.min(256, (W - 32) / 2);
  const x = p ? 9.6 : 8;
  const inner = width - 2 * (x + 2);
  const number = p ? 56 : 59;
  const row = p ? 25.6 : 27.2;
  const top = p ? 21 : 24.3;
  const size = p ? 12 : 13.6;
  const line = p ? 15 : 16;
  const amount = () => ({ ...label(rect(inner - number, p ? 2 : 3.6, number, line), p ? 13 : 14), align: 'end' as const });
  const unit = () => ({ ...label(rect(0, 3.2, p ? 24 : 16.4, line + 1), p ? 11 : size, '#d0d0d0'), align: 'start' as const });
  const ac = p ? 43.7 : 57.1;
  return {
    hero: label(rect(edge, Math.max(1, bottom - (p ? 77 : 90)), width, p ? 76 : 87.4), size),
    foe: label(rect(W - 4 - width, 3, width, p ? 46 : 60.2), size),
    stats: {
      name: { ...label(rect(0, p ? 1.2 : 1.4, inner, size), size), align: 'start' as const },
      heroHP: amount(), heroMP: amount(), foeHP: amount(),
    },
    gauges: {
      header: label(rect(x, p ? 3 : 4.8, inner, size * 1.2), size),
      health: label(rect(x, top, inner, p ? 20.8 : 24.8), size),
      mana: label(rect(x, top + row, inner, p ? 20.8 : 24.8), size),
      ac: label(rect(inner - ac, p ? 2 : 1.4, ac, p ? 10.4 : size), p ? 10.4 : size, white, 400),
      hpLabel: unit(), mpLabel: unit() },
  };
}

function copy(box: Rect, size: number, lines = 1, color = white, weight = 400) {
  const slot = label(box, Math.min(size, box.height / lines * .9), color, weight);
  slot.type.uppercase = false;
  return { ...slot, lines };
}

function endingBox(title: string, W: number, reading: number, advance: Measure) {
  const maxHeight = reading - bannerTop(reading) - 8;
  const paddingY = Math.min(10, maxHeight * .11);
  const paddingX = Math.min(20, W * .04);
  const words = ('†\u00a0' + title.toUpperCase() + '\u00a0†').split(' ');
  for (let sizePx = 32; ; sizePx--) {
    const type = { family: 'UprightSerif', weight: 700, sizePx, color: ink, tracking: .1, uppercase: true };
    const widths = words.map(word => advance(word, type));
    const space = advance(' ', type);
    const limit = W - 20 - 2 * paddingX;
    let rows = 1, line = 0;
    for (const word of widths) {
      if (line && line + space + word > limit) { rows++; line = 0; }
      line += (line ? space : 0) + word;
    }
    const height = rows * sizePx * 1.15 + 2 * paddingY;
    if (sizePx > 10 && (height > maxHeight || Math.max(...widths) > limit)) continue;
    const width = (rows === 1 ? line : limit) + 2 * paddingX + 4;
    const box = rect((W - width) / 2, reading - height - 8, width, height);
    return { ...label(box, sizePx), lines: rows, paddingX, paddingY, type };
  }
}

function wrappedRows(text: string, width: number, step: number) {
  let row = 1, n = 0;
  for (const word of text.split(' ')) {
    if (n && (n + 1 + word.length) * step > width) { row++; n = 0; }
    n += (n ? 1 : 0) + word.length;
  }
  return row;
}

// Courier Prime uses a single advance. Find the narrowest whole-word wrap in columns.
function columnsFor(text: string, lines: number) {
  let lo = Math.max(Math.ceil(text.length / lines), ...text.split(' ').map(word => word.length));
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (wrappedRows(text, mid, 1) <= lines) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

// Botanical Lecture can inflict confusion, a goulash burn and a stagger stun on one critical roll.
const longestRoll = content.playerConfig.name + ' rolled 23 CRITICAL HIT! deals 16 DAMAGE Inflicted Confusion! Inflicted Burn! Inflicted Stun!';
const rollWidths = [2, 3].map(lines => ({ lines, cells: columnsFor(longestRoll, lines) }));
const skillNames = new Map(content.playerConfig.skills.map(skill => [skill.id, skill.name]));

function questionPanel(W: number, H: number, p: boolean, question: string, answers: readonly string[]) {
  const centre = (width: number, top: number, height: number) => rect((W - width) / 2, top, width, height);
  const inner = W - (p ? 32 : 64);
  const questionWidth = Math.min(inner * (p ? .95 : .9), Math.max(1, question.length) * (p ? 32 : 40) * .6001);
  const answerWidth = Math.min(480, inner * .9);
  const questionSize = p ? 32 : 40;
  const answerSize = p ? 27.2 : 32;
  const gap = p ? 6 : 8;
  const lines = wrappedRows(question, questionWidth, questionSize * .6);
  const textWidth = answerWidth - (p ? 28 : 36);
  const rows = Array.from({ length: 3 }, (_, i) =>
    wrappedRows(answers[i] ?? '', textWidth, answerSize * .6));
  const heights = rows.map(n => (p ? 20 : H < 400 && n === 1 ? 46 : 28) + n * (p ? 31 : 37));
  const clockHeight = p ? 72 : H < 400 ? 72 : 109;
  const textHeight = lines * questionSize * 1.4;
  const total = 41 + clockHeight + (p ? 28 : 40) + textHeight + heights.reduce((a, b) => a + b) + 2 * gap;
  const scale = Math.min(1, (H - 4) / total);
  let y = (H - total * scale) / 2;
  function take(width: number, height: number, space: number) {
    const box = centre(width, y, height * scale);
    y += (height + space) * scale;
    return box;
  }
  const progress = label(take(226.6, 33, 8), 28.8 * scale, '#ddd', 400, 1.6 / 28.8);
  const timer = copy(take(115.2, clockHeight, p ? 12 : 16), (p ? 64 : 96) * scale, 1, white, 700);
  const prompt = copy(take(questionWidth, textHeight, p ? 16 : 24), questionSize * scale, lines);
  const controls = heights.map((height, i) => ({
    ...copy(take(answerWidth, height, gap), answerSize * scale, rows[i]),
    paddingX: (answerWidth - textWidth * scale) / 2,
  }));
  return { progress, controls, log: [prompt, timer] };
}

function overlays(W: number, H: number, p: boolean, screen: string, title: string, reading: number, advance: Measure, labels: readonly string[]) {
  const centre = (width: number, top: number, height: number) => rect((W - width) / 2, top, width, height);
  const quiz = questionPanel(W, H, p, screen === 'quiz' ? title : '', screen === 'quiz' ? labels : []);
  const size = p ? 20 : Math.min(28.8, Math.max(19.2, W * .02286));
  const continueH = 26 + Math.round(size * 1.14);
  const button = Math.min(continueH, H * .13);
  const hint = screen === 'tarot' && labels[0] === 'Click to reveal';
  const gutter = p ? 0 : Math.max(0, (H - 505 - continueH) / 2);
  const cardY = Math.max(34, gutter + (hint ? 17 : 0));
  const tarot = screen === 'tarot';
  const span = (H - button - 20) / 3;
  const cardH = p ? Math.min(span - 10, 143) : Math.min(H * (H < 400 ? .285 : .37), 200);
  const cardW = cardH * .7;
  const compactCards = !p && H < 400;
  const spreadW = compactCards ? W / 3 : W * .294;
  const inset = compactCards ? 3 : 6;
  const cards = Array.from({ length: 4 }, (_, i) => {
    if (!tarot) return centre(Math.min(190, W * .45), H * .13, H * .3);
    return rect(p ? 10 : W / 2 + (i - 1) * spreadW - cardW / 2, p ? 10 + span * i : cardY, cardW, cardH);
  });
  const spread = cards.slice(0, 3).map(card => {
    const x = p ? card.width + 20 : card.x + card.width / 2 - spreadW / 2 + inset;
    const width = p ? W - x - 10 : spreadW - 2 * inset;
    const y = p ? card.y : cardY + 12 + card.height;
    const size = p ? span - 8 : H - gutter - y - button - 12;
    const name = Math.min(compactCards ? 24 : 56, size * .26);
    return {
      name: label(rect(x, y, width, name), Math.min(28.8, name * .75)),
      detail: copy(rect(x, y + name, width, size - name), 25.6, p ? 5 : 7, '#ededed'),
    };
  });
  const readingHint = tarot && title !== '';
  const width = Math.min((W - 40) * .9, title.length * size * .6 + 1);
  const rows = readingHint ? wrappedRows(title, width, size * .6) : 1;
  const height = Math.min(H - 48 - continueH, rows * 1.8 * size);
  const hintY = (H - height - continueH - 30) / 2;
  const panel = {
    controls: [readingHint ? copy(centre(66 + size * 4.8, hintY + height + 30, continueH), size, 1, white, 700)
      : hint ? copy(centre(144, p ? H / 2 - 72 : cardY - 34, 32), 16) :
      copy(centre(Math.min(W - 20, 66 + size * 4.8), H - gutter - button, button), size)],
    log: [copy(centre(W - 40, H * .45, H * .19), 20, 4),
      readingHint ? copy(centre(width, hintY, height), size, rows, '#ffd700') :
        copy(centre(W - 40, H * .65, H - button - H * .65 - 8), 22, 4, white)],
  };
  const endingTitle = screen === 'ending' && title ? endingBox(title, W, reading, advance)
    : screen === 'quiz' ? quiz.progress : label(centre(W, 4, 33), 28.8, '#ddd', 400, .05);
  return { quiz, panel, cards, spread, endingTitle };
}

const STORY_LINES = 2;

function textBox(W: number, H: number, font: number, rows: number, footer: number) {
  const box = font * (1 + rows * 1.5) + 4;
  return { ...rect(10, H - footer - box, W - 20, box), paddingX: 18, paddingY: 2 + font * .5, lines: rows,
    align: 'start' as const, type: { family: 'UprightSerif', weight: 400, color: ink, sizePx: font } };
}

function printGeometry(w: number, h: number, p: boolean, lines?: number) {
  const border = p || h < 500 ? 3 : 4;
  const phone = !p && h <= 500;
  const width = p ? .95 * w - 20 : Math.min(.95 * w - 40, h * (phone ? .98 : 1.2));
  const compact = !p && w <= 900;
  const height = p ? Math.min(width * 16 / 9, h * .8) : Math.min(width * .92, h - (phone ? 48 : 84));
  const wrapper = height + (p ? 93 + h * .05 : phone ? 48 : 84);
  const frame = rect(Math.floor((w - width) * 32) / 64 + border, snap((h - wrapper) / 2) + (p ? 83 : phone ? 45 : 64) + border,
    width - 2 * border, height - 2 * border);
  const { width: W, height: H } = frame;
  const font = Math.max(compact ? 12 : 0, W * 1.18 * (p ? .03 : .013));
  const frameType = W * 1.18 * .011;
  const header = p ? w * .045 + 8 : Math.max(32, Math.round(frameType * 1.13) + 10 + frameType * .4);
  const rows = Math.max(1, Math.min(lines ?? (p ? 4 : phone ? 2 : 3), Math.floor(((H - header - (p ? 160 : 96)) / font - 1) / 1.5)));
  return { frame, border, header, font, legacyStory: textBox(W, H, font, rows, p ? 140 : phone ? 72 : 76) };
}

export const classic: LayoutProvider = (base, { width: w, height: h }, theme, _style, lines, count, screen, commands, labels, title, advance) => {
  if (theme !== 'manga') return base;
  const p = base.orientation === 'portrait';
  const print = printGeometry(w, h, p, lines);
  const { legacyStory } = print;
  const phone = !p && h <= 500;
  const compact = !p && w <= 900;
  const mobile = phone || (p && w <= 600);
  const titleH = phone ? 40 : Math.min(46, Math.max(38, h - 560));
  const frame = mobile ? rect(0, titleH, w, h - titleH) : print.frame;
  const border = mobile ? 0 : print.border;
  const H = frame.height;
  const column = phone ? Math.min(Math.floor(w * .54), w - 308) : 0;
  const W = frame.width - column;
  const fullArt = ['quiz', 'tarot', 'memory'].includes(screen);
  const artFrame = fullArt ? frame : { ...frame, width: column || frame.width };
  const fileWidth = Math.max(p ? 1080 : 1920, w * (p ? 1920 : 1080) / h);
  const frameType = W * 1.18 * .011;
  const font = mobile ? (w < 400 || phone ? 19 : 20) : print.font;
  const rows = Math.min(STORY_LINES, lines ?? STORY_LINES);
  const footer = mobile && p ? Math.min(140, Math.max(116, H - 430)) : phone || p ? 140 : 76;
  const story = textBox(W, H, font, rows, footer);
  const y = story.y;
  const logFont = p ? 17.6 : phone ? 15 : Math.min(Math.max(17.6, w * .016), 25.6);
  // One picture edge keeps the same crop and symmetric group mattes going into combat.
  const logSpace = p ? 240.12 : logFont * 4.4 + 123.4;
  const header = phone ? y : Math.max(mobile ? 42 : print.header, y - 4 - Math.min(portraitAspect * W, H - logSpace));
  const button = p ? w * .035 : Math.max(compact ? 12 : 0, W * 1.18 * .012);
  const buttonH = Math.round(button * 1.12) + (compact ? 25 : 26);
  const stacked = p || phone;
  const actionH = stacked ? footer - 8 : 64;
  const actionY = H - actionH;
  const columns = stacked ? (count > 3 ? 2 : 1) : Math.max(1, Math.min(3, count));
  const choiceRows = Math.max(1, Math.ceil(count / columns));
  const single = !stacked && count === 1;
  const choiceW = single ? Math.min(W - 16, Math.max(180, 54 + (labels[0]?.length ?? 0) * button * .65)) : (W - 8) / columns - 8;
  const choiceSize = stacked && count > 1 ? 16 : button;
  const padding = p ? count > 1 ? 34 : 42 : w <= 900 ? 26 : 54;
  const wraps = labels.slice(0, count).map(text => wrappedRows(text, choiceW - padding, choiceSize * .65));
  const desired = Array.from({ length: choiceRows }, (_, i) => {
    const n = Math.max(1, ...wraps.slice(i * columns, (i + 1) * columns));
    const extra = p && count > 1 ? 30 : !p && w <= 900 && count > 1 ? 22 : 26;
    return n * Math.round(choiceSize * 1.12) + extra;
  });
  const space = (stacked ? actionH - 4 : 72) - (choiceRows - 1) * 8;
  const scale = Math.min(1, space / desired.reduce((a, b) => a + b));
  const buttonCentre = stacked ? footer / 2 : 36;
  let next = H - buttonCentre - ((choiceRows - 1) * 8 + desired.reduce((a, b) => a + b) * scale) / 2;
  const positions = desired.map(height => {
    const top = next;
    next += height * scale + 8;
    return { top, height: height * scale };
  });
  const choices = base.choices.slice(0, count).map((_, i) => {
    const row = positions[Math.floor(i / columns)] as { top: number; height: number };
    const x = single ? (W - choiceW) / 2 : 8 + i % columns * (choiceW + 8);
    const lines = wraps[i] ?? 1;
    return { ...label(rect(x, row.top, choiceW, row.height), Math.min((row.height - 6) / lines * .9, choiceSize), ink, 700, .05),
      paddingX: scale < 1 ? 6 : padding / 2, paddingY: Math.max(0, (row.height - lines * Math.round(choiceSize * 1.12)) / 2), lines };
  });
  const groupSize = Math.min(choiceSize, ...choices.map(slot => slot.type.sizePx));
  for (const slot of choices) slot.type.sizePx = groupSize;
  const artY = H * (p ? .05 : .04);
  const reading = phone ? H : y - header - 4;
  const artH = Math.min(H * (p ? .55 : w <= 900 ? .60 : .56), (screen === 'ending' ? bannerTop(reading) : reading) - 4 - artY);
  const sprite = screen === 'ending' ? Math.min(reading*.22, artFrame.width*.28) : Math.min(artH, artFrame.width * .7, 400);
  const submenu = commands.includes('main');
  const items = submenu && (commands[0] === 'main' || commands.some(input => itemIcons.has(input)));
  const short = H < 400;
  const logEdge = phone ? 0 : reading;
  const logY = submenu ? Math.max(0, H - 352) : logEdge;
  const rowH = logFont * (p ? 1.6 : 1.8);
  const commandTop = H - (p || phone ? 88 : 116);
  const logGap = p ? 10 : phone ? 4 : 2;
  const available = commandTop - logEdge;
  const place = Math.min(rowH * 2, (available - 3 * logGap) / 2);
  const centre = logEdge + available / 2;
  const insetX = phone ? 10 : p ? 12 : 12 + .8 * logFont;
  const logWidth = W - 2 * insetX;
  const cell = advance('0', { family: 'Courier Prime', weight: 400, sizePx: 1, color: white });
  const fit = (width: number, cells: number) => Math.floor(width * 100 / (cell * cells)) / 100;
  const message = rollWidths.map(({ lines, cells }) => ({
    lines, size: Math.min(logFont, .9 * place / lines, fit(logWidth, cells)),
  })).reduce((a,b) => a.size >= b.size ? a : b);
  const log = base.log.map((_, i) => {
    const top = i ? centre - logGap / 2 - place : centre + logGap / 2;
    const slot = copy(rect(insetX, top, logWidth, place), message.size, message.lines, i ? '#bcbcbc' : white);
    return { ...slot, align: 'start' as const, blockAlign: i ? 'end' as const : 'start' as const };
  });
  const commandW = W / 2 - (p ? 24 : 20);
  const commandH = p || phone ? 36 : 48;
  const backSize = p ? 17.6 : Math.max(compact ? 13 : 0, frameType);
  const backH = p ? 46 : Math.round(backSize * 1.12) + 18;
  const backY = H - (p ? 20 : 24) - backH + (items ? 4 : 0);
  const itemTop = logY + 50;
  const itemH = Math.min(44, (backY - itemTop) / Math.max(1, commands.length - 1));
  const entryW = W / 2 - 30;
  const skillLine = Math.round(logFont * 1.125);
  const listTop = logY + (short ? 43 : 33 + skillLine);
  const listH = backY - listTop - 2;
  const first = Math.min(33.6 + 2 * skillLine, listH / 3 + 18);
  const rest = Math.min(Math.max(59.2, skillLine + 32), (listH - first - 12) / 2);
  const gap = Math.min(16, (listH - first - rest * 2) / 2);
  const entry = (i: number) => {
    const row = Math.floor(i / 2);
    return rect(26 + i % 2 * (entryW + 8), listTop + (row ? first + gap + (row - 1) * (rest + gap) : 0), entryW, row ? rest : first);
  };
  const controls = base.controls.map((_, i) => {
    const action = commands[i];
    if (action === 'main') return copy(rect(24, backY, W - 48, backH), backSize);
    if (items) {
      return { ...copy(rect(24, itemTop + i * itemH, W - 48, itemH - 4), 17.6), paddingX: 12, align: 'start' as const };
    }
    if (submenu) {
      return copy(entry(i), logFont, 2, action ? white : '#888');
    }
    const row = i < 4 ? Math.floor(i / 2) : -1;
    return { ...label(rect((p ? 20 : 16) + i % 2 * (commandW + 8), commandTop + row * (commandH + 8),
      commandW, commandH), p ? 12 : phone ? 15 : 19.2, white, 700, .05), paddingX: 6 };
  });
  const itemSize = Math.min(17.6, .9 * (itemH - 4) / 2);
  const skillRows = commands.map((action, i) => {
    const { height } = entry(i);
    const gap = action ? Math.min(18, height * .24) : 2;
    const line = Math.min(skillLine, (height - gap - 4) / 2);
    return { gap, line, y: (height - 2 * line - gap) / 2 };
  });
  const skillSize = Math.min(logFont, ...skillRows.flatMap(({ line }, i) => {
    const action = commands[i] ?? '';
    if (items || action === 'main' || action === 'more') return [];
    return [fit(entryW - 12, (skillNames.get(action) ?? 'Locked').length), .9 * line];
  }));
  const controlFields = submenu ? controls.map((slot, i) => {
    const action = commands[i];
    if (action === 'main' || action === 'more') return;
    const { width, height } = slot;
    if (items) {
      const start = action && itemIcons.has(action) ? 46.6 : 10;
      const benefit = Math.min(6 * itemSize * cell + 1, width * .32);
      return [
        { ...copy(rect(start, 0, width - start - benefit - 16, height), itemSize, 2), align: 'start' as const, blockAlign: 'center' as const },
        { ...copy(rect(width - benefit - 10, 0, benefit, height), itemSize, 1, '#d0d0d0'), align: 'end' as const },
      ];
    }
    const row = skillRows[i];
    if (!row) return;
    const { y, line, gap } = row;
    const color = action ? white : '#808080';
    return [
      copy(rect(4, y, width - 12, line), skillSize, 1, color),
      copy(rect(4, y + line + gap, width - 12, line), skillSize, 1, color),
    ];
  }) : undefined;
  const { quiz, panel, cards, spread, endingTitle } = overlays(screen === 'ending' ? artFrame.width : frame.width, H, p, screen, title, reading, advance, labels);
  const round = items ? label(rect(24, logY + 20, W - 48, 25), 16, '#f39c12')
    : label(rect(24, logY + 24, W - 48, Math.round(logFont * 1.125)), logFont, '#ffd700');
  const speechSize = p ? 20 : Math.min(28.8, Math.max(19.2, W * .02286));
  const naturalWidth = Math.max(120, title.length * .6 * speechSize + 40);
  const speechWidth = Math.min(W - 8, naturalWidth);
  const speechRows = speechWidth === naturalWidth ? 1 : Math.min(3, wrappedRows(title, speechWidth - 40, speechSize * .6));
  const speechHeight = Math.min(available - 8, short ? 72 : 98, 20 + speechRows * Math.round(speechSize * 1.14));
  const { gauges, ...stats } = panels(p, artFrame.width, H, phone ? H : logEdge);
  const hero = stats.hero;
  const speechY = centre - speechHeight / 2;
  const taunt = { ...copy(rect((W - speechWidth) / 2, speechY, speechWidth, speechHeight),
    speechSize, speechRows, '#333'), paddingX: 12, paddingY: 7 };
  const hitY = hero.y - 1.5 * logFont;
  const impact = rect(stats.foe.x - 104, stats.foe.y, 100, 24);
  const dice = [0, 1].map(i => label(rect((W - 72) / 2, logY + 10 + i * 2, 72, rowH * 1.6), logFont * 1.3, white));
  const locked = entry(5);
  for (const slot of [story, ...choices, ...controls, ...log, round, taunt, ...dice, locked]) slot.x += column;
  return {
    ...base, ...stats, story, choices, controls, log, endingTitle, round, taunt, dice,
    hud: compact ? { ...base.hud, menu: { ...base.hud.menu, x: base.hud.menu.x - 32, width: 96, height: 96 } } : base.hud,
    caption: copy(rect(0, 0, W, 18), 16, 1, ink), notice: story,
    panels: { cards: panel, quiz, battle: { controls, log } },
    spriteBox: { width: sprite / 2, height: sprite }, spriteAnchor: { x: artFrame.width * (screen === 'ending' ? .9 : .5), y: screen === 'ending' ? sprite : artH },
    viewport: {
      skin: 'classic', frame, artFrame, legacyStory,
      crop: framing(artFrame, fullArt ? H : reading, fullArt || phone ? H : logEdge, { ...stats, impact }, frame.width),
      cards, spread, controlFields, controlIcons: commands.map(action => items ? itemIcons.get(action) : undefined),
      timing: { dice: 1800, interval: 70, speech: 2500, damage: 4000, intro: 1500 }, preferSentences: true, developerTools: true, choicesOnReveal: true, endingOrnament: '†', quietBattleStart: true, gauges,
      variables: { column, 'button-centre': buttonCentre, 'files-width': fileWidth, 'files-side': (fileWidth - (p ? 1080 : 1920)) / 2, 'art-width': artFrame.width, 'title-h': titleH, 'hit-player': hero.x + hero.width / 2, 'hit-size': logFont, 'skill-size': skillSize,
        'hit-y': hitY, 'impact-x': impact.x, 'impact-y': impact.y, 'impact-w': impact.width,
        border, header, menu: frameType, button, 'back-size': backSize, 'combat-font': Math.min(28.8, p ? 20 : speechSize), 'button-h': buttonH, 'header-y': y - header,
        'reset-x': mobile ? 4 : p ? 12 : w - 56, 'reset-y': mobile ? (titleH - 34) / 2 : p ? 10 : h - 56,
        'art-y': artY, 'art-h': artH },
      parts: {
        ...(items ? { inventory: rect(column + 24, itemTop, W - 48, commands[0] === 'main' ? 30 : backY - itemTop) } : {}),
        ...(submenu && labels[4] === '??? Locked' ? { locked } : {}),
        picture: rect(frame.x - border, frame.y - border, frame.width + 2 * border, frame.height + 2 * border),
        reading: phone ? rect(column, 0, W, H) : rect(0, reading, W, H - reading),
        actions: rect(column, actionY, W, actionH),
        shade: rect(0, 0, frame.width, screen === 'ending' ? reading : H),
        combat: rect(column, logY, W, H - logY),
      },
      controls: p ? { normal: 'Play', auto: 'Auto', skip: 'Skip', advance: 'TAP TO CONTINUE' }
        : { normal: '▶', auto: '▶|', skip: '▶▶|', advance: compact ? 'TAP TO CONTINUE' : 'CONTINUE' },
    },
  };
};
