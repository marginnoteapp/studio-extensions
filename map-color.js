// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 脑图智能配色 · Smart Map Colors. The AI reads the map's outline, sets one colour principle and gives each card its
 * colour by it; cards already that colour are left alone.
 */

/** What it says, in Chinese, with the English of it; `{0}` is filled in, `{0|card|cards}` goes by the number. */
const EN = {
  '已停下{0}': 'Stopped: {0}',
  '（无标题）': '(untitled)',
  '脑图上还没有卡': 'The map has no cards yet',
  '正在给脑图配色 {0}/{1}…': 'Colouring the map {0}/{1}…',
  '正在给脑图配色…': 'Colouring the map…',
  '脑图智能配色': 'Smart Map Colors',
  '配色不用改：{0}': 'Colours are fine as they are: {0}',
  '改了 {0} 张卡的颜色（⌘Z 一次撤回）：{1}': 'Recoloured {0} cards (one ⌘Z takes it back): {1}',
};
let lang = 'zh';
const tr = (zh, ...values) => (lang === 'en' ? EN[zh] : zh).replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => (one === undefined ? values[i] : Number(values[i]) === 1 ? one : many));

/** A task the person stopped says so and ends quietly; any other error is Studio's to tell her. */
async function stopped(ctx, what, work) {
  try {
    return await work;
  } catch (error) {
    // By name: in the sandbox it is a plain Error that says so.
    if (error?.name === 'AbortError') { ctx.ui.status(tr('已停下{0}', what)); return null; }
    throw error;
  }
}

const MAP_COLOR_ID = 'pg.map-color';
/** Cards one question is about; the first one's principle goes into the rest. */
const COLOR_BATCH = 60;

export const manifest = {
  id: MAP_COLOR_ID,
  name: '脑图智能配色',
  version: '0.2.0',
  permissions: ['read:map', 'propose:changes', 'ai:fast'],
  contributes: {
    commands: [{ id: 'color', title: '脑图智能配色', scope: 'set', callable: true, hint: '按层级和内容给每张卡上色' }],
    aiTasks: [{
      id: 'colors', scope: 'card', tier: 'person', output: 'fields', trigger: 'user', model: 'fast',
      prompt: 'You colour the cards of a MarginNote mind map so its structure reads at a glance. MarginNote has 16 card colours, by index: 0 淡黄, 1 淡绿, 2 淡蓝, 3 淡粉, 4 黄, 5 绿, 6 青, 7 红, 8 橙, 9 深绿, 10 深蓝, 11 深红, 12 白, 13 浅灰, 14 中灰, 15 紫. Every card already has a colour; recolouring gives each card the colour the principle says, whatever it has now. You get the outline: one card a line, "n|indent title", indent = depth. When no principle is given, set one first: 3 to 6 colours, by what the cards are (topic and level, or kind such as definition / theorem / method / example); different top-level branches get clearly different colour families, a deep colour for a top-level card and a lighter one of its family below. Write principle as one short line of at most 60 characters in ui_language, in the form 「<which colour each top-level branch gets>，<how the cards below follow>」, naming the branches or kinds of these cards. When a principle is given, follow it and copy it into principle unchanged. In lines give one line per card of the outline, "n|colour index", like 12|10.',
      fields: { principle: 'string', lines: 'string[]' }, required: ['principle', 'lines'],
      inputs: { outline: 'string', principle: 'string' },
    }],
  },
};

/** The map in reading order, with depth; the AI's drafts are not hers yet and stay as they are. */
function mapOrder(state) {
  const order = [];
  const walk = (id, depth) => {
    for (const child of state.children[id] ?? []) {
      const card = state.cards[child];
      if (!card) continue;
      if (!card.draft) order.push({ card, depth });
      walk(child, depth + 1);
    }
  };
  walk('__root__', 0);
  return order;
}

function words(card) {
  const ex = card.excerpt;
  return (card.title || (ex?.kind === 'text' ? ex.text : ex?.ocrText) || card.text || tr('（无标题）')).replace(/\s+/g, ' ').slice(0, 40);
}

export async function run(ctx) {
  lang = ctx.lang;
  const state = await ctx.read.state();
  const order = mapOrder(state);
  if (!order.length) { ctx.ui.status(tr('脑图上还没有卡')); return false; }
  const offers = [];
  let principle = '';
  for (let start = 0; start < order.length; start += COLOR_BATCH) {
    const batch = order.slice(start, start + COLOR_BATCH);
    ctx.ui.status(order.length > COLOR_BATCH ? tr('正在给脑图配色 {0}/{1}…', start, order.length) : tr('正在给脑图配色…'));
    const outline = batch.map((c, i) => `${i + 1}|${'  '.repeat(Math.min(c.depth, 6))}${words(c.card)}`).join('\n');
    const answer = await stopped(ctx, tr('脑图智能配色'), ctx.ai.run('colors', { outline, principle }));
    if (!answer) return false;
    principle ||= answer.principle.slice(0, 300);
    for (const line of answer.lines) {
      const m = /^\s*(\d+)\s*[|｜]\s*(\d+)/.exec(line);
      const card = m && batch[Number(m[1]) - 1]?.card;
      const color = Number(m?.[2]);
      if (card && color <= 15 && card.color !== color) offers.push({ id: card.id, color });
    }
  }
  if (!offers.length) { ctx.ui.status(tr('配色不用改：{0}', principle)); return true; }
  const { placed } = await ctx.propose.changes(offers);
  if (placed) ctx.ui.status(tr('改了 {0} 张卡的颜色（⌘Z 一次撤回）：{1}', placed, principle));
  return !!placed;
}
