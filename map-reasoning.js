// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 脑图推演 · Reasoning on the map: 往下推, 还缺什么, 归纳 and 分组. 往下推 and 还缺什么 ask for a page under the card: the directions
 * are its headings, and the person takes what they want with 「＋」. 归纳 and 分组 propose cards over the ones there are.
 */

/** What it says, in Chinese, with the English of it; `{0}` is filled in, `{0|card|cards}` goes by the number. */
const EN = {
  '文档': 'Document',
  '图片摘录': 'Image excerpt',
  '（空白卡）': '(blank card)',
  '能推出什么': 'What follows',
  '举例': 'Examples',
  '反例': 'Counterexamples',
  '成立条件': 'When it holds',
  '和别的论文比': 'Compare with other papers',
  '适用到案情': 'Apply to a case',
  '例外与但书': 'Exceptions and provisos',
  '易混点': 'Easily confused',
  '反方观点': 'Opposing view',
  '已停下{0}': 'Stopped: {0}',
  'AI 正在归纳这 {0} 张卡…': 'The AI is summarizing these {0} cards…',
  '归纳': 'Summarize',
  'AI 正在归纳这 {0} 张…': 'The AI is summarizing these {0}…',
  'AI 归纳：「{0}」{1}。采纳或不要都是一步': 'AI summary: "{0}"{1}. Accepting or discarding is a single step',
  '——{0}': ' — {0}',
  '这张卡下面至少要有六张子卡': 'This card needs at least six child cards',
  'AI 正在给「{0}」下的 {1} 张卡分组…': 'The AI is grouping the {1} cards under "{0}"…',
  '这张卡': 'this card',
  '分组': 'Group',
  'AI 正在给这 {0} 张分组…': 'The AI is grouping these {0}…',
  '：{0}': ': {0}',
  'AI 分了 {0} 组{1}{2}。采纳或不要都是一步': 'The AI made {0} {0|group|groups}{1}{2}. Accepting or discarding is a single step',
  '；{0} 张没归进组，留在原处': '; {0} {0|card was|cards were} not grouped and stayed in place',
  '这张卡下面至少要有两张子卡': 'This card needs at least two child cards',
};
let lang = 'zh';
const tr = (zh, ...values) => (lang === 'en' ? EN[zh] : zh).replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => (one === undefined ? values[i] : Number(values[i]) === 1 ? one : many));
const isEnglishUI = () => lang === 'en';

/** A card or a source named inside a line. */
const NAME_CHARS = 28;
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
const cutName = (text, n) => { const chars = Array.from(text); return chars.length > n ? `${chars.slice(0, n).join('').trim()}…` : text; };

const docTitle = (doc) => oneLine(doc?.name.replace(/\.pdf$/i, '') ?? '');

/** A document by its spine name, else its title. */
function sourceName(state, bookmd5) {
  const doc = state.documents[bookmd5];
  return cutName(oneLine(doc?.spineName ?? '') || docTitle(doc), NAME_CHARS) || tr('文档');
}

/** A card by its title, else how its excerpt begins. */
function cardLabel(card) {
  const text = card.title || (card.excerpt?.kind === 'text' ? card.excerpt.text : card.excerpt ? (card.excerpt.ocrText || tr('图片摘录')) : tr('（空白卡）'));
  return text.length > 16 ? `${text.slice(0, 16)}…` : text;
}

/** The line a page shows under an inference the sources do not state (as the 「AI 推断」 mark on a card says). */
function inferredLine(english = isEnglishUI()) {
  return english ? '(Inferred: the sources do not say this directly.)' : '（推断：资料里没有直接这么说）';
}

/** What 问 AI is asked: the card by its title, the directions (往下推) or the kinds of gap (还缺什么), the recalled passages. */
function reasonQuestion(kind, card, opts = {}) {
  const english = opts.english ?? isEnglishUI();
  const title = card.title.replace(/\s+/g, ' ').trim().slice(0, 80);
  const inferred = inferredLine(english);
  const lines = [];
  if (kind === 'deduce') {
    const directions = opts.directions ?? [];
    if (english) {
      lines.push(`Take "${title}" further: reason forward from this card, as one page.`,
        '- One "##" heading for each of these directions, its name as given:',
        ...directions.map((d) => `  - ${d.label}: ${d.instructionEn ?? d.instruction}`));
    } else {
      lines.push(`往下推「${title}」：从这张卡往下推，写成一页。`,
        '- 下面每个方向各写一个「##」小标题，方向名照抄：',
        ...directions.map((d) => `  - ${d.label}：${d.instruction}`));
    }
  } else if (english) {
    lines.push(`What is missing from "${title}": look at this card and the branch under it, and find the missing link or the side it leaves out, as one page.`,
      '- One "##" heading for each kind of gap there really is (such as "A missing step", "A side not covered", "An unstated assumption").',
      '- Do not repeat what the cards of the branch already say.');
  } else {
    lines.push(`还缺什么「${title}」：看这张卡和它下面这一枝，缺了哪一环、漏了哪一面，写成一页。`,
      '- 真缺的每一种各写一个「##」小标题（比如「缺的一环」「没讲到的一面」「没交代的前提」），没有的种类不写。',
      '- 这一枝的卡已经说了的，不要重复。');
  }
  if (english) {
    lines.push(`- Under it, each ${kind === 'deduce' ? 'inference' : 'gap'} gets a "###" heading of its own, written as one whole sentence that says it (never "Counterexample 1"): the heading alone must tell what it is.`,
      '- Where the sources back it, quote that sentence word for word under the heading.',
      `- Where nothing in the sources says it and you worked it out yourself, put the line "${inferred}" under the heading, then one or two sentences on how you got there.`,
      `- Two to four under each heading are enough. A ${kind === 'deduce' ? 'direction' : 'kind'} with nothing that holds up gets one line saying so; never pad it.`);
  } else {
    lines.push(`- 下面每一条${kind === 'deduce' ? '推断' : '缺口'}单独一个「###」小标题，写成一句完整的话（不写「反例 1」「缺口 2」这类编号），只看标题就知道这条说的是什么。`,
      '- 资料里有依据的，在小标题下逐字引那一句原文。',
      `- 资料里找不到依据、是你自己推出来的，在小标题下单独写一行「${inferred}」，再用一两句说你是怎么推出来的。`,
      `- 每个小标题下两到四条就够。某个${kind === 'deduce' ? '方向' : '种类'}想不出站得住的，就在它下面写一行说没找到，不要硬凑。`);
  }
  const passages = opts.passages ?? [];
  if (passages.length) {
    lines.push(english ? 'Related passages found across the study set (quote them word for word where they back a line; the program finds their page):'
      : '从整个学习集找来的相关原文（哪条能作依据就逐字引用，程序会去找出处）：',
      ...passages.map((p) => (english ? `- "${p.name}", p. ${p.page}: ${p.text}` : `- 《${p.name}》第 ${p.page} 页：${p.text}`)));
  }
  return lines.join('\n');
}

/** The whole instruction, with the study set's own directions: from the card's command, or 往下推「…」 typed or asked again. */
function reasonTask(kind, title, skillId, passages = []) {
  return reasonQuestion(kind, { title }, { ...(kind === 'deduce' ? { directions: deduceDirections(skillId) } : {}), passages });
}

/** The question as the person sees it (on the card, on the page, in the box when asked again): short. */
function reasonSaid(kind, title, english = isEnglishUI()) {
  const t = title.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (english) return kind === 'deduce' ? `Take "${t}" further` : `What is missing from "${t}"`;
  return kind === 'deduce' ? `往下推「${t}」` : `还缺什么「${t}」`;
}

const GENERAL_DIRECTIONS = [
  { get label() { return tr('能推出什么'); }, instruction: '能从这张卡推出什么', instructionEn: 'What follows from this card' },
  { get label() { return tr('举例'); }, instruction: '给这张卡举几个具体的例子', instructionEn: 'Give concrete examples of this card' },
  { get label() { return tr('反例'); }, instruction: '找这张卡的反例或不成立的情况', instructionEn: 'Find counterexamples or cases where this card does not hold' },
  { get label() { return tr('成立条件'); }, instruction: '这张卡在什么条件下成立', instructionEn: 'Under what conditions does this card hold' },
];

const BY_SKILL = {
  academic: [
    { get label() { return tr('能推出什么'); }, instruction: '能从这张卡推出什么（区分研究证明了的和只是推测的）', instructionEn: 'What follows from this card (distinguish what the study proved from what is speculation)' },
    { get label() { return tr('反例'); }, instruction: '找这张卡的反例、混杂因素或不成立的情况', instructionEn: 'Find counterexamples, confounding factors, or cases where this does not hold' },
    { get label() { return tr('成立条件'); }, instruction: '这个结论在什么样本、条件、边界下成立', instructionEn: 'Under what sample, conditions, and boundary limits does this conclusion hold' },
    { get label() { return tr('和别的论文比'); }, instruction: '研究集里别的论文对这张卡是支持、扩展还是矛盾', instructionEn: 'How do other papers in the study set support, extend, or contradict this card' },
  ],
  'exam-law': [
    { get label() { return tr('适用到案情'); }, instruction: '把这条规则逐个要件涵摄到一个具体案情', instructionEn: 'Apply this rule element by element to a concrete fact pattern' },
    { get label() { return tr('例外与但书'); }, instruction: '这张卡有哪些但书、例外或不适用的情形', instructionEn: 'What provisos, exceptions, or non-application cases apply to this card' },
    { get label() { return tr('易混点'); }, instruction: '和这张卡容易混淆的规则或罪名，区别在哪', instructionEn: 'Which easily confused rules or doctrines differ from this card, and how' },
    { get label() { return tr('反方观点'); }, instruction: '这张卡的反方观点或相反的判决思路', instructionEn: 'What counterarguments or opposing judicial reasoning challenge this card' },
  ],
};

function deduceDirections(id) {
  const list = (id && BY_SKILL[id]) || GENERAL_DIRECTIONS;
  return isEnglishUI() ? list.map((d) => ({ label: d.label, instruction: d.instructionEn ?? d.instruction })) : list;
}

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

async function induce(ctx, { selected }) {
  if (selected.length < 2) return;
  ctx.ui.status(tr('AI 正在归纳这 {0} 张卡…', selected.length));
  const result = await stopped(ctx, tr('归纳'), ctx.ai.run('induce', { cardIds: selected }, { ghost: { kind: 'frame', cardIds: selected, text: tr('AI 正在归纳这 {0} 张…', selected.length) } }));
  if (!result) return;
  const report = await ctx.propose.grouping({ groups: [{ parentTitle: result.title, childIds: selected }] });
  if (report.placed) ctx.ui.status(tr('AI 归纳：「{0}」{1}。采纳或不要都是一步', result.title, result.why ? tr('——{0}', trimEnd(result.why)) : ''));
}

async function group(ctx, { card }) {
  if (!card) return false;
  const state = await ctx.read.state();
  const kids = (state.children[card.id] ?? []).filter((id) => !state.cards[id]?.draft);
  if (kids.length < 6) { ctx.ui.status(tr('这张卡下面至少要有六张子卡')); return false; }
  ctx.ui.status(tr('AI 正在给「{0}」下的 {1} 张卡分组…', card.title || tr('这张卡'), kids.length));
  const result = await stopped(ctx, tr('分组'), ctx.ai.run('group', { cardId: card.id }, { ghost: { kind: 'frame', cardIds: kids, text: tr('AI 正在给这 {0} 张分组…', kids.length) } }));
  if (!result) return false;
  const report = await ctx.propose.grouping({ attachTo: card.id, groups: result.groups });
  if (!report.placed) return false;
  // Counted on the map after the proposal, not from the model's answer.
  const left = ((await ctx.read.state()).children[card.id] ?? []).filter((id) => kids.includes(id)).length;
  // The model's sentence describes its own groups; when the gate left one out, it no longer fits.
  const why = report.placed === result.groups.length && result.why ? tr('：{0}', trimEnd(result.why)) : '';
  ctx.ui.status(tr('AI 分了 {0} 组{1}{2}。采纳或不要都是一步', report.placed, why, left > 0 ? tr('；{0} 张没归进组，留在原处', left) : ''));
  return true;
}

function trimEnd(text) {
  return text.replace(/[。.]+$/, '');
}

export const manifest = {
  id: 'pg.map-reasoning',
  name: '脑图推演',
  version: '0.1.0',
  permissions: ['read:map', 'read:source', 'ai:fast', 'propose:documents', 'propose:grouping', 'ai:strong'],
  contributes: {
    commands: [
      { id: 'deduce', title: '往下推', scope: 'map', callable: true, when: 'card.single && !card.draft', hint: '从这张卡往下推，写成一页挂在下面：能推出什么、举例、反例、成立条件各一节，要哪条点「＋」上图' },
      { id: 'fill', title: '还缺什么', scope: 'map', callable: true, when: 'card.single && !card.draft && card.childCount >= 2', hint: '看这一枝缺了哪一环或哪一面，写成一页挂在下面，要哪条点「＋」上图' },
      { id: 'group', title: '分组', scope: 'map', callable: true, when: 'card.single && !card.draft && card.childCount >= 6', hint: '把子卡分成 2–4 组，每组一张中间卡' },
      { id: 'induce', title: '归纳', scope: 'map', when: 'multi.count >= 2 && multi.sameParent && !multi.hasDraft', hint: '给这几张卡起一张父卡，说出它们的共同点' },
    ],
    // Studio's own two questions: named here, their prompts are Studio's.
    aiTasks: [
      { id: 'induce', scope: 'siblings', tier: 'person', output: 'grouping', trigger: 'user', model: 'strong' },
      { id: 'group', scope: 'branch', tier: 'person', output: 'grouping', trigger: 'user', model: 'strong' },
    ],
  },
};

export async function run(ctx, input) {
  lang = ctx.lang;
  switch (input.commandId) {
    case 'deduce': case 'fill': return reason(ctx, input.commandId, input);
    case 'induce': return induce(ctx, input);
    default: return group(ctx, input);
  }
}

/**
 * One page about the card. No direction picked first and no 「先让我写一张」 switch (write your own card, select it and ask).
 * Across the study set: what other books and old cards say about it goes with the question.
 */
async function reason(ctx, kind, { card }) {
  if (!card) return false;
  const state = await ctx.read.state();
  // Run from a button of the person's, where the card may have none.
  if (kind === 'fill' && (state.children[card.id] ?? []).length < 2) { await ctx.ui.status(tr('这张卡下面至少要有两张子卡')); return false; }
  const found = await recall(ctx, card);
  const passages = found.filter((p) => p.text.trim()).map((p) => ({ name: sourceName(state, p.bookmd5), page: p.page, text: p.text.trim().slice(0, PASSAGE_CHARS) }));
  const title = cardLabel(card);
  // Shown on the card and the page: 往下推「…」; what the model is told: the whole instruction.
  const { ended } = await ctx.ai.page(card.id, { said: reasonSaid(kind, title), ask: reasonTask(kind, title, state.skillId, passages) });
  return ended === 'page';
}

/** Of each recalled passage at most. */
const PASSAGE_CHARS = 1200;
/** Passages recalled for 往下推 at most. */
const DEDUCE_RECALL = 5;

/**
 * read.retrieve on the card and its ancestor chain: passages of the study set's documents, and old cards
 * that quote one. Walking ancestors means a bare child title like 「什么时候有害」 under 「认知卸载」
 * still retrieves the right cross-book passages instead of searching 「什么时候有害」 in isolation.
 */
async function recall(ctx, card) {
  const state = await ctx.read.state();
  const ancestors = [];
  const seen = new Set([card.id]);
  let cursor = card.id;
  while (ancestors.length < 4) {
    const parentId = Object.keys(state.children).find((p) => p !== '__root__' && state.children[p]?.includes(cursor));
    if (!parentId || seen.has(parentId)) break;
    seen.add(parentId);
    const parentCard = state.cards[parentId];
    if (parentCard) ancestors.unshift(parentCard);
    cursor = parentId;
  }
  const own = card.excerpt?.kind === 'text' ? card.excerpt.text ?? '' : card.text ?? '';
  // When this card is title-only, pull a brief excerpt from the nearest ancestor that has one.
  let parentText = '';
  if (!own) {
    for (let i = ancestors.length - 1; i >= 0; i--) {
      const a = ancestors[i];
      const t = a.excerpt?.kind === 'text' ? a.excerpt.text ?? '' : a.text ?? '';
      if (t.trim()) { parentText = t.trim().slice(0, 120); break; }
    }
  }
  const chainTitles = ancestors.slice(-3).map((a) => a.title).filter(Boolean);
  const query = [...chainTitles, card.title, own || parentText].filter(Boolean).join(' ').slice(0, 320).trim();
  if (!query) return [];
  // Not the AI pages: what the books say, not what an earlier answer said. retrieve leaves their pages out by
  // itself; a card quoting one is left out here.
  const fromBook = (md5) => !!state.documents[md5] && !state.documents[md5].run;
  try {
    const result = await ctx.read.retrieve(query, { excludeCardIds: [card.id, ...ancestors.map((a) => a.id)], limit: DEDUCE_RECALL + 3 });
    const out = [];
    for (const hit of result.hits) {
      if (out.length >= DEDUCE_RECALL) break;
      if (hit.source === 'docs') { if (fromBook(hit.bookmd5)) out.push({ bookmd5: hit.bookmd5, page: hit.page, text: hit.text }); continue; }
      const excerpt = (await ctx.read.card(hit.cardId))?.excerpt;
      if (excerpt?.kind === 'text' && fromBook(excerpt.bookmd5)) out.push({ bookmd5: excerpt.bookmd5, page: excerpt.startPage, text: `${hit.title}：${excerpt.text}` });
    }
    return out;
  } catch (error) {
    console.warn('[map-reasoning] recall failed; 往下推 / 还缺什么 go on without it', error);
    return [];
  }
}
