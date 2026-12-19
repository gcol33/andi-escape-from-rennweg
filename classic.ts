import { bannerTop, framing, portraitAspect } from './framing.ts';
import content from './content.json' with { type: 'json' };
import { itemIcons } from './item-icons.ts';
import type { LayoutProvider, Measure, Rect } from 'sceneweaver/view/layout';

// Use the same subpixel grid for both edges of a centred frame.
const snap = (px: number) => Math.round(px * 32) / 32;
const rect = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });
const ink = '#0a0a0a';
const white = '#fff';

const storySize = 20;
export const phoneUI = {
  margin: 16, shadow: 3, border: 2, gap: 8, rowGap: 12, touch: 44, titleHeight: 48,
  tool: 32, action: 38, command: 36, tile: 48, buttonPadding: 18, icon: 18,
  line: 28, textPadding: 8, choiceLine: 16, labelInset: 8, tileInset: 6, compactLine: 21, compactPanelInset: 6,
  story: storySize, label: storySize * .8, secondary: storySize * .7,
  body: storySize * .85, message: storySize * .9, title: storySize * 1.3,
};
const ui = phoneUI;
function label(box: Rect, sizePx: number, color = white, weight = 700, tracking = 0) {
  return { ...box, typeScale: 1, paddingX: 0, paddingY: 0, lines: 1, align: 'center' as const,
    type: { family: 'Courier Prime', weight, sizePx, color, uppercase: true, tracking } };
}

function panels(p: boolean, W: number, bottom: number, mobile: boolean, font: number, compression: number) {
  const edge = mobile ? ui.margin : 12;
  const vertical = edge - compression * (ui.margin - ui.compactPanelInset);
  const width = mobile ? 156 : p ? (W - 25.6) / 2 : Math.min(256, (W - 32) / 2);
  const x = mobile ? 6 : 8;
  const inner = width - 2 * (x + 2);
  const number = mobile ? 69 : Math.max(60, font * 3.5);
  const row = mobile ? 24 - 3 * compression : 27.2;
  const top = mobile ? 22 - 2 * compression : 24.3;
  const size = mobile ? ui.label : Math.max(13.6, font * .8);
  const line = mobile ? 18 : Math.max(16, size);
  const secondary = mobile ? ui.secondary : Math.max(13.6, font * .7);
  const amount = () => ({ ...label(rect(inner - number, mobile ? 1 : 3.6, number, line), Math.max(14, size)), align: 'end' as const });
  const unit = () => ({ ...label(rect(0, 2, 22, line + 1), secondary, '#d0d0d0'), align: 'start' as const });
  const ac = 4.3 * secondary;
  const heroH = mobile ? 72 - 8 * compression : 87.4;
  const foeH = mobile ? 48 : 60.2;
  return {
    referenceBottom: edge + foeH,
    hero: label(rect(edge, bottom - vertical - heroH, width, heroH), size),
    foe: label(rect(W - edge - width, vertical, width, foeH - 4 * compression), size),
    stats: {
      name: { ...label(rect(0, mobile ? 0 : 1.4, inner, size), size), align: 'start' as const },
      heroHP: amount(), heroMP: amount(), foeHP: amount(),
    },
    gauges: {
      header: label(rect(x, mobile ? 2 : 4.8, inner, size * 1.2), size),
      health: label(rect(x, top, inner, mobile ? 21 : 24.8), size),
      mana: label(rect(x, top + row, inner, mobile ? 21 : 24.8), size),
      ac: label(rect(inner - ac, 1.4, ac, secondary), secondary, white, 400),
      hpLabel: unit(), mpLabel: unit() },
  };
}

function copy(box: Rect, size: number, lines = 1, color = white, weight = 400) {
  const slot = label(box, Math.min(size, box.height / lines * .9), color, weight);
  slot.type.uppercase = false;
  return { ...slot, lines };
}

function endingBox(title: string, W: number, reading: number, advance: Measure, mobile: boolean) {
  const maxHeight = reading - bannerTop(reading) - 8;
  const paddingY = Math.min(10, maxHeight * .11);
  const paddingX = Math.min(20, W * .04);
  const words = ('†\u00a0' + title.toUpperCase() + '\u00a0†').split(' ');
  for (let sizePx = 32; ; sizePx--) {
    const type = { family: 'UprightSerif', weight: 700, sizePx, color: ink, tracking: .1, uppercase: true };
    const widths = words.map(word => advance(word, type));
    const space = advance(' ', type);
    const limit = W - (mobile ? 2 * ui.margin + 4 : 20) - 2 * paddingX;
    let rows = 1, line = 0;
    for (const word of widths) {
      if (line && line + space + word > limit) { rows++; line = 0; }
      line += (line ? space : 0) + word;
    }
    const height = rows * sizePx * 1.15 + 2 * paddingY;
    if (sizePx > 10 && (height > maxHeight || Math.max(...widths) > limit)) continue;
    const width = mobile ? W - 2 * ui.margin : (rows === 1 ? line : limit) + 2 * paddingX + 4;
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
const rollWidths = [2, 3, 4].map(lines => ({ lines, cells: columnsFor(longestRoll, lines) }));
const skillNames = new Map(content.playerConfig.skills.map(skill => [skill.id, skill.name]));

function actionHeight(lines: number, tight = 0, lineHeight = ui.choiceLine) {
  const inset = ui.labelInset - tight * ui.border;
  return Math.max(ui.action, lines * lineHeight + 2 * inset);
}

function phoneQuiz(width: number, height: number, question: string, answers: readonly string[]) {
  const x = ui.margin;
  const inner = width - 2 * x;
  const lines = wrappedRows(question, inner, ui.story * .601);
  const rows = Math.max(1, ...answers.map(text => wrappedRows(text, inner - 2 * ui.labelInset, ui.message * .601)));
  const answerH = actionHeight(rows, 0, ui.story);
  const promptH = lines * 24;
  const total = 24 + 36 + promptH + 3 * answerH + 5 * ui.gap;
  let y = (height - total) / 2;
  function take(h: number) {
    const box = rect(x, y, inner, h);
    y += h + ui.gap;
    return box;
  }
  const progress = label(take(24), ui.body, '#ddd', 400, .05);
  const timer = copy(take(36), 30, 1, white, 700);
  const prompt = copy(take(promptH), ui.story, lines);
  const controls = Array.from({ length: 3 }, () => ({
    ...copy(take(answerH), ui.message, rows), paddingX: ui.labelInset,
    paddingY: (answerH - rows * ui.story) / 2, blockAlign: 'center' as const,
  }));
  return { progress, controls, log: [prompt, timer] };
}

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

function overlays(W: number, H: number, p: boolean, screen: string, title: string, reading: number, advance: Measure, labels: readonly string[], mobile: boolean) {
  const centre = (width: number, top: number, height: number) => rect((W - width) / 2, top, width, height);
  const quiz = mobile ? phoneQuiz(W, H, screen === 'quiz' ? title : '', screen === 'quiz' ? labels : []) : questionPanel(W, H, p, screen === 'quiz' ? title : '', screen === 'quiz' ? labels : []);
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
  const endingTitle = screen === 'ending' && title ? endingBox(title, W, reading, advance, mobile)
    : screen === 'quiz' ? quiz.progress : label(centre(W, 4, 33), 28.8, '#ddd', 400, .05);
  if (mobile && screen === 'memory') {
    const { margin, gap, body, action } = ui;
    const inner = W - 2 * margin;
    const bottom = H - margin - action;
    const firstH = p ? 100 : 60;
    const imageH = Math.min(196, bottom - margin - 36 - gap - 8 * gap - firstH);
    const imageW = imageH * .7;
    const content = [
      copy(centre(inner, bottom - 8 * gap - firstH, firstH), body, p ? 5 : 3),
      copy(centre(inner, bottom - 7 * gap, 48), body, 2),
    ];
    const recap = {
      controls: [copy(centre(inner, bottom, action), ui.label)],
      log: content,
    };
    return { quiz, panel: recap, cards: cards.map(() => centre(imageW, margin + 36, imageH)),
      spread, endingTitle: label(centre(inner, margin, 28), ui.message) };
  }
  if (mobile && tarot) {
    const { margin, gap, body, action } = ui;
    const inner = W - 2 * margin;
    const bottom = H - margin - action;
    const area = bottom - margin - gap;
    const across = p ? inner : (inner - 2 * gap) / 3;
    const down = p ? (area - 2 * gap) / 3 : area;
    const imageH = p ? Math.min(120, down) : Math.min(100, Math.max(44, down - 170));
    const imageW = imageH * .7;
    const deck = cards.map((_, i) => rect(margin + (p ? 0 : (across - imageW) / 2 + i * (across + gap)),
      margin + (p ? i * (down + gap) : 0), imageW, imageH));
    const fields = deck.slice(0, 3).map((card,i) => {
      const x = p ? card.x + imageW + gap : margin + i * (across + gap);
      const width = p ? W - margin - x : across;
      const y = p ? card.y : card.y + imageH + gap;
      const space = down - (p ? 0 : imageH + gap);
      const name = label(rect(x, y, width, 38), body);
      const detailH = space - 38;
      const detail = copy(rect(x, y + 38, width, detailH), body, Math.floor(detailH / 19), '#ededed');
      return { name:{ ...name, lines:2 }, detail };
    });
    const textRows = Math.max(1, wrappedRows(title, inner, ui.message * .601));
    const textHeight = textRows * 23;
    const top = readingHint ? (H - textHeight - 30 - action) / 2 : margin;
    const phonePanel = {
      controls:[copy(rect(margin, readingHint ? top + textHeight + 30 : bottom, inner, action), body)],
      log: [copy(centre(inner, margin, 28), ui.body), copy(rect(margin, top, inner, textHeight), ui.message, textRows, '#ffd700')],
    };
    return { quiz, panel:phonePanel, cards:deck, spread:fields, endingTitle };
  }
  return { quiz, panel, cards, spread, endingTitle };
}

function phoneChoices(width: number, labels: readonly string[], measure: Measure, tight: number, gap: number) {
  const full = width - 2 * ui.margin - ui.shadow;
  const inner = full - 2 * ui.labelInset;
  const step = measure('0', { family: 'Courier Prime', weight: 700, sizePx: 1, color: ink });
  const columns = labels.map(text => columnsFor(text, 2));
  const advance = Math.min(step * ui.label, (inner - 1) / Math.max(1, ...columns));
  const rows = labels.map(text => text.length * advance <= inner ? 1 : 2);
  const height = actionHeight(Math.max(1, ...rows), tight);
  return labels.map((_, i) => {
    const lines = rows[i] ?? 1;
    // The narrowest whole-word wrap balances both lines without changing the type size.
    const wrap = lines === 1 ? inner : (columns[i] ?? 0) * advance + 1;
    const box = rect(ui.margin, i * (height + ui.shadow + gap), full, height);
    return { ...label(box, ui.label, ink, 700, advance / ui.label - step),
      paddingX: (full - wrap) / 2, paddingY: (height - lines * ui.choiceLine) / 2, lines, blockAlign: 'center' as const };
  });
}

const STORY_LINES = 3;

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

function phoneRegion(rows: number, tight: number, count: number) {
  const actionGap = ui.touch - ui.action - ui.shadow;
  const actionRows = count === 3 ? 3 : 2;
  const compact = actionRows === 3 ? tight : 0;
  // Share the two-row allowance between leading and wrapped buttons, keeping the picture edge fixed.
  const shared = actionRows === 2 ? ui.margin * (1 - tight) : 0;
  const extra = count === 2 ? shared : 0;
  const lineHeight = ui.line - compact * (ui.line - ui.compactLine) - extra / (rows + 1);
  const storyH = rows * lineHeight + 2 * ui.textPadding - compact * ui.gap - extra / (rows + 1);
  const actionsH = actionRows * (actionHeight(2, tight) + ui.shadow) + (actionRows - 1) * actionGap - shared + extra;
  const rowGap = ui.gap - tight * (ui.gap - (ui.touch - ui.tool) / 2);
  const blockH = ui.tool + 2 * rowGap + storyH + actionsH;
  return { actionGap, actionsH, lineHeight, rowGap, storyH, blockH, extra };
}

export const classic: LayoutProvider = (base, { width: w, height: h }, theme, _style, lines, count, screen, commands, labels, title, advance, entryChoices = count) => {
  if (theme !== 'manga') return base;
  const p = base.orientation === 'portrait';
  const print = printGeometry(w, h, p, lines);
  const { legacyStory } = print;
  const phone = !p && h <= 500;
  const compact = !p && w <= 900;
  const mobile = phone || (p && w <= 600);
  const tight = mobile ? Math.max(0, Math.min(1, p ? (664 - h) / 81 : (390 - h) / 48)) : 0;
  const titleH = ui.titleHeight - (p ? tight : 0) * (ui.titleHeight - ui.touch);
  const frame = mobile ? rect(0, titleH, w, h - titleH) : print.frame;
  const border = mobile ? 0 : print.border;
  const H = frame.height;
  const column = phone ? Math.max(342, Math.min(Math.floor(w * .53), w - 354)) : 0;
  const W = frame.width - column;
  const fullArt = ['quiz', 'tarot', 'memory'].includes(screen);
  const artFrame = fullArt ? frame : { ...frame, width: column || frame.width };
  const fileScale = Math.min(w / (p ? 1080 : 1920), h / (p ? 1920 : 1080));
  const fileWidth = w / fileScale;
  const fileBox = (x: number, y: number, width: number, height: number) =>
    rect(x / fileScale, y / fileScale, width / fileScale, height / fileScale);
  const fileCell = (i: number) => {
    const stride = (w - 2 * ui.margin + ui.gap) / 3;
    const height = p ? ui.tile : ui.touch;
    const y = h / 2 - 2 * height - ui.gap + Math.floor(i / 3) * (height + ui.gap);
    return { ...copy(fileBox(ui.margin + i % 3 * stride, y, stride - ui.gap, height), ui.label / fileScale, 2, ink),
      paddingY: (height - 36) / (2 * fileScale),
      blockAlign: 'center' as const };
  };
  const frameType = W * 1.18 * .011;
  const baseFont = mobile ? ui.story : print.font;
  const rows = Math.min(STORY_LINES, lines ?? STORY_LINES);
  const { actionGap, actionsH, lineHeight, rowGap, storyH, blockH, extra } = phoneRegion(rows, tight, entryChoices);
  const balance = (H - blockH + ui.action + ui.shadow - actionsH + extra) / 2;
  const outer = phone ? Math.min((H - blockH) / 2, Math.max(ui.margin, balance)) : ui.margin;
  const footer = mobile ? outer + rowGap + actionsH : p ? 140 : 80;
  const story = textBox(W, H, baseFont, rows, footer);
  if (mobile) Object.assign(story, rect(ui.margin,H - footer - storyH,W - 2 * ui.margin,storyH), { paddingX: 12, paddingY: (storyH - rows * lineHeight) / 2 });
  const logFont = mobile ? ui.message : p ? 17.6 : Math.min(Math.max(17.6, w * .016), 25.6);
  const logSpace = p ? 240.12 : logFont * 4.4 + 123.4;
  const header = mobile ? ui.tool : print.header;
  // Align reading and combat so centred group pictures retain equal mattes.
  if (!mobile) {
    const top = Math.min(story.y, Math.min(portraitAspect * W, H - logSpace) + header + 4);
    story.height += story.y - top;
    story.y = top;
    if (!p) {
      const leading = 1.48;
      story.paddingY = 9;
      story.type.sizePx = (story.height - 2 * story.paddingY) / (STORY_LINES * leading);
    }
  }
  const font = story.type.sizePx;
  const y = story.y;
  const button = mobile ? ui.label : Math.max(font, compact ? 12 : 0);
  const buttonH = mobile ? ui.action : Math.round(button * 1.12) + (compact ? 25 : 26);
  const stacked = p || phone;
  const actionH = mobile ? actionsH : stacked ? footer - 8 : 64;
  const actionY = H - actionH - (mobile ? outer : 0);
  const columns = stacked ? 1 : Math.max(1, Math.min(3, count));
  const choiceRows = Math.max(1, Math.ceil(count / columns));
  const single = !stacked && count === 1;
  const choiceW = single ? Math.min(W - 16, Math.max(180, 54 + (labels[0]?.length ?? 0) * button * .65)) : (W - 8) / columns - 8;
  const captions = labels.slice(0, count);
  const padding = p ? count > 1 ? 34 : 42 : 20;
  const columnsNeeded = Math.max(1, ...captions.map(text => columnsFor(text, 2)));
  const choiceSize = stacked ? count > 1 ? 16 : button : Math.min(button, single ? button : (footer - 20 - 18) / (2 * 1.12), (choiceW - padding - 1) / (.65 * columnsNeeded));
  const wraps = captions.map(text => wrappedRows(text, choiceW - padding, choiceSize * .65));
  const desired = Array.from({ length: choiceRows }, (_, i) => {
    const n = Math.max(1, ...wraps.slice(i * columns, (i + 1) * columns));
    const extra = count === 1 ? 26 : p ? 30 : 18;
    return n * Math.round(choiceSize * 1.12) + extra;
  });
  const space = (stacked ? actionH - 4 : actionH) - (choiceRows - 1) * 8;
  const scale = Math.min(1, space / desired.reduce((a, b) => a + b));
  const buttonCentre = mobile ? outer + actionsH / 2 : footer / 2;
  let next = H - buttonCentre - ((choiceRows - 1) * 8 + desired.reduce((a, b) => a + b) * scale) / 2;
  const positions = desired.map(height => {
    const top = next;
    next += height * scale + 8;
    return { top, height: height * scale };
  });
  const choices = mobile ? phoneChoices(W, labels.slice(0, count), advance, tight, actionGap).map(slot => ({
    ...slot, y: count === 1 ? H - (footer + slot.height + ui.shadow) / 2 : actionY + slot.y,
  })) : base.choices.slice(0, count).map((_, i) => {
    const row = positions[Math.floor(i / columns)] as { top: number; height: number };
    const x = single ? (W - choiceW) / 2 : 8 + i % columns * (choiceW + 8);
    const lines = wraps[i] ?? 1;
    const wrap = columnsFor(captions[i] ?? '', lines) * choiceSize * .65 + 1;
    const inset = stacked ? scale < 1 ? 6 : padding / 2 : Math.max(padding / 2, (choiceW - wrap) / 2);
    return { ...label(rect(x, row.top, choiceW, row.height), Math.min((row.height - 6) / lines * .9, choiceSize), ink, 700, .05),
      paddingX: inset, paddingY: Math.max(0, (row.height - lines * Math.round(choiceSize * 1.12)) / 2), lines };
  });
  const groupSize = Math.min(choiceSize, ...choices.map(slot => slot.type.sizePx));
  for (const slot of choices) slot.type.sizePx = groupSize;
  const artY = H * (p ? .05 : .04);
  const pictureHeight = (block: number) => Math.min(H - ui.margin - rowGap - block, portraitAspect * W);
  const reading = phone ? H : mobile ? pictureHeight(blockH) : y - header - 4;
  const range = mobile && p && !fullArt ? {
    short: pictureHeight(phoneRegion(rows, tight, 3).blockH),
    tall: pictureHeight(phoneRegion(rows, tight, 1).blockH),
  } : undefined;
  const artH = Math.min(H * (p ? .55 : w <= 900 ? .60 : .56), (screen === 'ending' ? bannerTop(reading) : reading) - 4 - artY);
  const sprite = screen === 'ending' ? Math.min(reading*.22, artFrame.width*.28) : Math.min(artH, artFrame.width * .7, 400);
  const submenu = commands.includes('main');
  const items = submenu && (commands[0] === 'main' || commands.some(input => itemIcons.has(input)));
  const short = H < 400;
  const logEdge = phone ? 0 : reading;
  const logY = submenu && !mobile ? Math.max(0, H - 352) : logEdge;
  const rowH = logFont * (p ? 1.6 : 1.8);
  const commandH = mobile ? ui.command : 48;
  const shadow = mobile ? ui.shadow : 0;
  const commandTop = H - (mobile ? 2 * (commandH + shadow) + ui.gap + ui.margin : p ? 88 : 116);
  const available = commandTop - logEdge;
  const lineFill = mobile ? .96 : .9;
  const messageHeight = Math.max(...rollWidths.map(row => row.lines)) * ui.body / lineFill;
  const logGap = mobile ? Math.max(ui.border, Math.min(ui.gap, Math.floor((available - 2 * messageHeight) / 3))) : p ? 10 : 2;
  const place = Math.min(mobile ? 84 : rowH * 2, (available - 3 * logGap) / 2);
  const centre = logEdge + available / 2;
  const insetX = mobile ? ui.margin : p ? 12 : 12 + .8 * logFont;
  const logWidth = W - 2 * insetX;
  const cell = advance('0', { family: 'Courier Prime', weight: 400, sizePx: 1, color: white });
  const fit = (width: number, cells: number) => Math.floor(width * 100 / (cell * cells)) / 100;
  const message = rollWidths.map(({ lines, cells }) => ({
    lines, size: Math.min(logFont, lineFill * place / lines, fit(logWidth, cells)),
  })).reduce((a,b) => a.size >= b.size ? a : b);
  const log = base.log.map((_, i) => {
    const top = i ? centre - logGap / 2 - place : centre + logGap / 2;
    const slot = copy(rect(insetX, top, logWidth, place), message.size, message.lines, i ? '#bcbcbc' : white);
    if (mobile) slot.type.sizePx = message.size;
    return { ...slot, align: 'start' as const, blockAlign: i ? 'end' as const : 'start' as const };
  });
  const inset = mobile ? ui.margin : 24;
  const commandX = mobile ? inset : p ? 20 : 16;
  const commandW = W / 2 - commandX - 4 - shadow;
  const backSize = mobile ? ui.label : Math.max(font, frameType);
  const backH = mobile ? ui.command : p ? 46 : Math.round(backSize * 1.12) + 18;
  const backLimit = H - (mobile ? ui.margin : p ? 20 : 24) - backH;
  const itemCount = commands.filter(action => action && action !== 'main').length;
  const entryX = mobile ? inset : 26;
  const entryW = W / 2 - entryX - ui.gap / 2;
  const fieldWidth = entryW - 2 * ui.labelInset;
  const nameRows = commands.map(action => Math.min(2,
    wrappedRows(skillNames.get(action) ?? action, fieldWidth, ui.body * cell)));
  const tiled = mobile && items && itemCount > 3;
  const tileRows = [0, 1, 2].map(row => {
    const start = 2 * row - Number(tiled);
    const wrap = nameRows.slice(Math.max(0, start), start + 2).includes(2);
    return wrap ? actionHeight(3) : ui.tile;
  });
  const tiles = tileRows.reduce((sum, height) => sum + height, 0);
  const menuGap = Math.min(ui.gap, (backLimit - logY - ui.story - tiles) / (tileRows.length + 2));
  const menuHeading = ui.story + 2 * menuGap;
  const itemTop = logY + (mobile ? menuHeading : 50);
  const gridH = tiles + tileRows.length * menuGap;
  const iconStart = 46.6;
  const itemDetail = 6 * ui.body * cell + 1;
  const nameSpace = W - 2 * inset - iconStart - itemDetail - ui.margin;
  const itemStride = (labels.some(text => text.length * ui.body * cell > nameSpace) ? ui.tile : ui.action) + ui.gap;
  const stackH = items && !tiled ? Math.max(itemCount, 1) * itemStride : gridH;
  const offset = mobile ? Math.max(0, (backLimit - itemTop - stackH) / 2) : 0;
  const backY = mobile ? Math.min(backLimit, itemTop + offset + stackH) : backLimit;
  const itemH = mobile ? itemStride
    : Math.min(44, (backY - itemTop) / Math.max(1, commands.length - 1));
  const skillLine = Math.round(logFont * 1.125);
  const listTop = logY + offset + (mobile ? menuHeading : short ? 43 : 33 + skillLine);
  const listH = backY - listTop - 2;
  const first = Math.min(33.6 + 2 * skillLine, listH / 3 + 18);
  const rest = Math.min(Math.max(59.2, skillLine + 32), (listH - first - 12) / 2);
  const gap = Math.min(16, (listH - first - rest * 2) / 2);
  const entry = (i: number) => {
    const row = Math.floor(i / 2);
    const x = entryX + i % 2 * (entryW + ui.gap);
    if (mobile) {
      const top = tileRows.slice(0, row).reduce((y,h) => y + h + menuGap, listTop);
      return rect(x, top, entryW, tileRows[row] ?? ui.tile);
    }
    return rect(x, listTop + (row ? first + gap + (row - 1) * (rest + gap) : 0), entryW, row ? rest : first);
  };
  const controls = base.controls.map((_, i) => {
    const action = commands[i];
    if (action === 'main') return copy(rect(inset, backY, W - 2 * inset, backH), backSize);
    if (items) {
      const index = mobile ? Math.min(i, Math.max(0, itemCount - 1)) : i;
      const full = W - 2 * inset;
      const box = tiled ? index ? entry(index + 1) : rect(inset, listTop, full, tileRows[0] ?? ui.tile)
        : rect(inset, itemTop + offset + index * itemH, full, itemH - (mobile ? ui.gap : 4));
      return { ...copy(box, mobile ? ui.body : 17.6), paddingX: 12, paddingY: mobile ? ui.tileInset : 0, align: 'start' as const };
    }
    if (submenu) {
      return copy(entry(i), logFont, 2, action ? white : '#888');
    }
    const row = i < 4 ? Math.floor(i / 2) : -1;
    return { ...label(rect(commandX + i % 2 * (commandW + ui.gap + shadow), commandTop + row * (commandH + ui.gap + shadow),
      commandW, commandH), mobile ? ui.label : 19.2, white, 700, .05), paddingX: 6 };
  });
  const itemSize = mobile ? ui.body : Math.min(17.6, .9 * (itemH - 4) / 2);
  const skillRows = commands.map((action, i) => {
    const { height } = entry(i);
    const gap = action ? Math.min(18, height * .24) : 2;
    const line = Math.min(skillLine, (height - gap - 4) / 2);
    return { gap, line, y: (height - 2 * line - gap) / 2 };
  });
  const skillSize = mobile ? ui.body : Math.min(logFont, ...skillRows.flatMap(({ line }, i) => {
    const action = commands[i] ?? '';
    if (items || action === 'main' || action === 'more') return [];
    return [fit(entryW - 12, (skillNames.get(action) ?? 'Locked').length), .9 * line];
  }));
  const controlFields = submenu ? controls.map((slot, i) => {
    const action = commands[i];
    if (action === 'main' || action === 'more') return;
    const { width, height } = slot;
    if (mobile && (!items || (tiled && i > 0))) {
      const lines = nameRows[i] ?? 1;
      const line = (height - 2 * ui.tileInset) / (lines + 1);
      const top = ui.tileInset;
      const fieldAt = (x: number, y: number, w: number, rows: number, color = white) => {
        const part = copy(rect(x, y, w, rows * line), ui.body, rows, color);
        part.type.sizePx = ui.body;
        return part;
      };
      return [fieldAt(ui.labelInset, top, fieldWidth, lines, action ? white : '#aaa'),
        fieldAt(items ? 28 : ui.labelInset, top + lines * line, items ? width - 28 - ui.labelInset : fieldWidth, 1)];
    }
    if (items) {
      const start = action && itemIcons.has(action) ? iconStart : 10;
      const benefit = Math.min(mobile ? itemDetail : 6 * itemSize * cell + 1, width * .32);
      const lines = mobile && height === ui.action ? 1 : 2;
      const paddingY = mobile ? ui.tileInset : 0;
      return [
        { ...copy(rect(start, 0, width - start - benefit - ui.margin, height), itemSize, lines), paddingY, align: 'start' as const, blockAlign: 'center' as const },
        { ...copy(rect(width - benefit - 10, 0, benefit, height), itemSize, 1, '#d0d0d0'), paddingY, align: 'end' as const },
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
  const { quiz, panel, cards, spread, endingTitle } = overlays(screen === 'ending' ? artFrame.width : frame.width, H, p, screen, title, reading, advance, labels, mobile);
  const round = mobile ? label(rect(ui.margin, logY + offset + menuGap, W - 2 * ui.margin, ui.story), ui.body, items ? '#f39c12' : '#ffd700') : items ? label(rect(24, logY + 20, W - 48, 25), 16, '#f39c12')
    : label(rect(24, logY + 24, W - 48, Math.round(logFont * 1.125)), logFont, '#ffd700');
  const speechSize = mobile ? ui.body : p ? 20 : Math.min(28.8, Math.max(19.2, W * .02286));
  const naturalWidth = Math.max(120, title.length * .6 * speechSize + 40);
  const speechWidth = mobile ? W - 2 * ui.margin : Math.min(W - 8, naturalWidth);
  const speechRows = mobile ? Math.max(1, wrappedRows(title,speechWidth-24,speechSize*.601)) : speechWidth === naturalWidth ? 1 : Math.min(3, wrappedRows(title, speechWidth - 40, speechSize * .6));
  const speechHeight = Math.min(available - 8, mobile ? available : short ? 72 : 98, 20 + speechRows * Math.round(speechSize * 1.14));
  const compression = mobile && p ? tight : 0;
  const { gauges, referenceBottom, ...stats } = panels(p, artFrame.width, phone ? H : logEdge, mobile, font, compression);
  const hero = stats.hero;
  const speechY = centre - speechHeight / 2;
  const taunt = { ...copy(rect((W - speechWidth) / 2, speechY, speechWidth, speechHeight),
    speechSize, speechRows, '#333'), paddingX: 12, paddingY: 7 };
  if (mobile) taunt.type.sizePx = ui.body;
  const damageWidth = mobile ? 68 : 146;
  const damageHeight = 28;
  const impact = rect(stats.foe.x - ui.rowGap - damageWidth, 5 - 3 * compression, damageWidth, damageHeight);
  const playerHit = rect(hero.x + hero.width + ui.rowGap, hero.y + hero.height - damageHeight, damageWidth, damageHeight);
  const dice = [0, 1].map(i => label(rect((W - 72) / 2, logY + 10 + i * 2, 72, rowH * 1.6), logFont * 1.3, white));
  const locked = entry(5);
  for (const slot of [story, ...choices, ...controls, ...log, round, taunt, ...dice, locked]) slot.x += column;
  return {
    ...base, ...stats, story, choices, controls, log, endingTitle, round, taunt, dice,
    files: mobile ? base.files.map((_, i) => fileCell(i)) : base.files,
    modes: mobile ? base.modes.map((_, i) => fileCell(i + base.files.length)) : base.modes,
    hud: mobile ? { ...base.hud, menu: { ...base.hud.menu, ...fileBox(w - ui.margin - ui.touch, ui.margin, ui.touch, ui.touch) } } : compact ? { ...base.hud, menu: { ...base.hud.menu, x: base.hud.menu.x - 32, width: 96, height: 96 } } : base.hud,
    caption: copy(rect(0, 0, W, 18), 16, 1, ink), notice: story,
    panels: { cards: panel, quiz, battle: { controls, log } },
    spriteBox: { width: sprite / 2, height: sprite }, spriteAnchor: { x: artFrame.width * (screen === 'ending' ? .9 : .5), y: screen === 'ending' ? sprite : artH },
    viewport: {
      skin: 'classic', frame, artFrame, legacyStory,
      crop: framing(artFrame, fullArt ? H : reading, fullArt || phone ? H : logEdge, { ...stats, impact, playerHit }, frame.width, referenceBottom, range),
      cards, spread, controlFields, controlIcons: commands.map(action => items ? itemIcons.get(action) : undefined),
      timing: { dice: 1800, interval: 70, speech: 2500, damage: 4000, intro: 1500 }, preferSentences: true, developerTools: true, choicesOnReveal: true, endingOrnament: '†', quietBattleStart: true, gauges,
      variables: { column, 'item-icon-size': tiled ? 18 : 28, 'item-icon-offset': tiled ? 10 : 0, 'announcement-top': stats.foe.y + stats.foe.height, 'announcement-space': hero.y - stats.foe.y - stats.foe.height, 'button-centre': (footer + ui.shadow) / 2, 'files-width': fileWidth, 'art-width': artFrame.width, 'title-h': titleH, 'hit-player': playerHit.x, 'picture-height': phone ? H : logEdge, 'skill-size': skillSize,
        'hit-y': playerHit.y, 'impact-x': impact.x, 'impact-y': impact.y, 'impact-w': impact.width, 'impact-h': impact.height,
        border, header, menu: frameType, button, 'back-size': backSize, 'combat-font': Math.min(28.8, p ? 20 : speechSize), 'button-h': buttonH, 'header-y': mobile ? (y + (phone ? 0 : reading) - header) / 2 : y - header,
        'reset-x': mobile ? ui.margin : p ? 12 : w - 56, 'reset-y': mobile ? (titleH - ui.tool) / 2 : p ? 10 : h - 56,
        'art-y': artY, 'art-h': artH },
      parts: {
        ...(items ? { inventory: rect(column + inset, itemTop + offset, W - 2 * inset, commands[0] === 'main' ? 30 : backY - itemTop - offset) } : {}),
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
