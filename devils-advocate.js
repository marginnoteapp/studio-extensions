// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 唱反调 · Devil's Advocate. The card and its branch, or with no card selected the whole map, are held against what the
 * study set's own documents say: what contradicts a card, a counterexample, a premise it does not state, a side it
 * leaves out. An objection may be wrong, so she sees it first: it waits as a mark on its card, listed in the column at
 * the right with the sentence it rests on (checked word for word here), and is a comment that begins 「拷问：」 once she
 * takes it. What the map leaves out altogether is a draft card.
 */

/** What it says, in Chinese, with the English of it; `{0}` is filled in, `{0|card|cards}` goes by the number. */
const EN = {
  '已停下{0}': 'Stopped: {0}',
  '拷问：': 'Ask:',
  '例外 反例 限制 不成立 前提': 'exception counterexample limitation fails premise',
  '唱反调': 'Devil\'s advocate',
  '这张卡上还没有能挑刺的话': 'This card has no words to challenge yet',
  '脑图上还没有卡': 'The map has no cards yet',
  '正在拿原文给卡片挑刺 {0}/{1}…': 'Testing cards against the source {0}/{1}…',
  '正在拿原文给 {0} 张卡挑刺…': 'Holding {0} cards against the sources…',
  '正在拿原文给这张卡挑刺…': 'Testing against the source…',
  '（看了离顶层最近的 {0} 张）': ' (looked at the {0} cards nearest the top)',
  '唱反调：对着 {0} 段原文看过了，没有找到站得住的矛盾或反例': 'Devil\'s Advocate: checked against {0} passages, no contradiction or counterexample that holds',
  '挑出 {0} 处，在右边等你看': '{0} to look at in the column on the right',
  '{0} 张盲区草稿等你看': '{0} blind-spot drafts to review',
  '唱反调：{0}{1}': 'Devil\'s Advocate: {0}{1}',
  '《{0}》第 {1} 页：「{2}」': '{0}, p. {1}: “{2}”',
  '（AI 的推断，没有原文出处）': '(AI inference, no source passage)',
  '没写上：卡已经不在了，或者已有这条评论': 'Not added: the card is gone or has this comment already',
  '加了 {0} 条「拷问」评论（⌘Z 一次撤回）': 'Added as comments: {0} (one ⌘Z takes it back)',
  '（无标题）': '(untitled)',
  '采纳': 'Accept',
  '不要': 'Don\'t keep',
  '✓ 全部采纳（{0}）': '✓ Accept all ({0})',
  '全部不要': 'Discard all',
  '正在找脑图没讲到的地方…': 'Looking for what the map leaves out…',
  '盲区：': 'Blind spot: ',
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

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

const DEVIL_ID = 'pg.devils-advocate';

/** The list of what waits for her, in the column at the right. */
const LIST = 'waiting';
/** What waits on a card, under this key of the extension's own marks. */
const MARK = 'doubts';

/** Cards one question looks at, and how many of a big map are looked at: the ones nearest the top. */
const BATCH = 12;
const MAX_CARDS = 36;
const CARD_CHARS = 170;
/** Pages the map is held against, by how each begins. */
const MAX_PAGES = 24;
/** All the passages of one question. */
const PASSAGES_CHARS = 3800;
const MAX_GAPS = 3;

const DOUBT = {
  id: 'doubt', scope: 'card', tier: 'person', output: 'fields', trigger: 'user', model: 'strong',
  prompt: 'You play devil\'s advocate for a reader: find what is wrong or missing in the cards of their mind map. `cards` are numbered [C1], [C2]…; `passages` are numbered [P1], [P2]… and come from the reader\'s own documents, each with its document and page. Look for: a passage that contradicts a card; a counterexample or a condition under which the card fails; a premise the card relies on and does not say; a side it leaves out that changes what it means. Judge whether what a card claims is true and complete as knowledge, never how the card is written: cards are excerpts and terms, so one that is cut off, short, repeated or off the subject of the passages is fine and gets no doubt. Only what would make a careful reader stop and think: at most four for several cards, most cards none, and an empty list is a good answer. When there is only one card, the reader wants that card challenged: look harder, and give the one or two strongest. In doubts give one string each, in the form `C2 | P5 | exact sentence | objection`: the card; the passage it rests on, or `-` when it is your own reasoning; a sentence copied word for word from that passage, or `-`; and the objection itself in ui_language, one or two plain sentences that say what is wrong and why, understandable without seeing the numbers (never write C2 or P5 in it). When `look_at` is given, look there first.',
  fields: { doubts: 'string[]' }, required: [], inputs: { cards: 'string', passages: 'string', look_at: 'string' },
};
const GAPS = {
  id: 'gaps', scope: 'card', tier: 'person', output: 'fields', trigger: 'user', model: 'strong',
  prompt: 'A reader made a mind map from their documents. `map` is its outline, one card a line, indented by level; `pages` are pages of the documents, numbered [1], [2]…, each with its document, its page and how it begins. Name the main ideas these documents teach (a theorem, a method, a concept, an argument) that no card of the map touches: at most three, the most important first, none when the map covers them. Name the idea itself, as specific as the page allows. The book, a chapter, an introduction, a table of contents or a set of exercises is not an idea. In gaps give one string each, in the form `7 | exact words | statement`: the number of the page it is on; a heading or a few words copied exactly from how that page begins, that name it; and in ui_language one short sentence that begins with the name of the idea and says what a reader without it cannot do (never write the number in it). When `look_at` is given, look there first.',
  fields: { gaps: 'string[]' }, required: [], inputs: { map: 'string', pages: 'string', look_at: 'string' },
};

export const manifest = {
  id: DEVIL_ID,
  name: '唱反调',
  version: '0.3.0',
  permissions: ['read:map', 'read:source', 'propose:cards', 'propose:changes', 'card-meta', 'ai:strong'],
  calls: ['studio.go'],
  contextKeys: { waiting: { marked: MARK } },
  contributes: {
    commands: [
      { id: 'question', title: '唱反调 · 找矛盾与盲区', scope: 'map', when: '!card.draft', callable: true, hint: '拿资料的原文给卡片挑刺：矛盾、反例、没说出的前提。没选卡就是整张图' },
      {
        id: 'about', title: '唱反调：盯着一处看…', scope: 'map', when: '!card.draft', callable: true, says: '唱反调：{focus}',
        options: [{ id: 'focus', label: '最想看哪里', kind: 'text', max: 120, placeholder: '比如：样本量、适用范围' }],
      },
      // Closed before all were decided: the way back to the rest.
      { id: LIST, title: '唱反调：还没处理的', scope: 'map', when: 'self.waiting', window: 'side' },
    ],
    aiTasks: [DOUBT, GAPS],
  },
};

const squash = (text) => text.replace(/\s+/g, ' ').trim();
/** Its title and its words, once where they are the same. */
const wordsOf = (card) => {
  const title = squash(card.title);
  const text = squash(card.excerpt ? (card.excerpt.kind === 'text' ? card.excerpt.text : card.excerpt.ocrText ?? '') : card.text ?? '');
  return title && text && !text.startsWith(title) ? `${title}：${text}` : text || title;
};

/** What is written under it, for a card looked at closely: what it explains there it does not leave out. */
const notesOf = (card) => {
  const notes = squash(card.comments.map((c) => (c.kind === 'text' && !c.text.startsWith(tr('拷问：')) ? c.text : '')).join(' ')).slice(0, 500);
  return notes ? ` (${notes})` : '';
};

/** The cards looked at, the ones nearest the top first: a branch, or the whole map. */
function cardsToQuestion(state, from) {
  const out = [];
  let level = from.length ? from : state.children.__root__ ?? [];
  const seen = new Set();
  while (level.length) {
    const next = [];
    for (const id of level) {
      const card = state.cards[id];
      if (!card || seen.has(id)) continue;
      seen.add(id);
      if (!card.draft && (wordsOf(card).match(/\p{L}/gu) ?? []).length >= 4) out.push(card);
      next.push(...(state.children[id] ?? []));
    }
    level = next;
  }
  return out;
}

/** The sentence as the passage has it (spaces and case aside); null when it is not there. */
function quoted(passage, said) {
  const flat = squash(passage);
  const want = squash(said).replace(/^["'“”「」]+|["'“”「」]+$/g, '');
  if (want.length < 4) return null;
  const at = flat.toLowerCase().indexOf(want.toLowerCase());
  return at < 0 ? null : flat.slice(at, at + want.length);
}

const bookName = (state, md5) => (state.documents[md5]?.name ?? '').replace(/\.pdf$/i, '');

const OF_THE_PASSAGES = /段落|材料|資料|资料|教材|文档|文檔|原文|passage|document|source text/i;

/** What the documents say about these cards, for and against, each passage once. The AI's own pages are no source. */
async function recall(ctx, state, cards, look) {
  const queries = cards.flatMap((c) => {
    const said = wordsOf(c).slice(0, 240);
    return cards.length <= 2 ? [said, `${said.slice(0, 120)} ${look || tr('例外 反例 限制 不成立 前提')}`] : [look ? `${said.slice(0, 160)} ${look}` : said];
  });
  const each = Math.max(2, Math.ceil(8 / queries.length));
  const found = await Promise.all(queries.map((q) => ctx.read.retrieve(q, { sources: ['docs'], limit: each + 2 })));
  const out = [];
  const seen = new Set();
  for (let i = 0; i < each + 2; i++) {
    for (const { hits } of found) {
      const hit = hits[i];
      if (hit?.source !== 'docs' || !state.documents[hit.bookmd5] || state.documents[hit.bookmd5].run) continue;
      const key = `${hit.bookmd5}:${hit.page}:${hit.text.slice(0, 40)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ bookmd5: hit.bookmd5, page: hit.page, text: squash(hit.text) });
    }
  }
  return out;
}

export async function run(ctx, { selected, args }) {
  lang = ctx.lang;
  const state = await ctx.read.state();
  const what = tr('唱反调');
  const all = cardsToQuestion(state, selected);
  const cards = all.slice(0, MAX_CARDS);
  if (!cards.length) { ctx.ui.status(selected.length ? tr('这张卡上还没有能挑刺的话') : tr('脑图上还没有卡')); return false; }
  const focus = args?.focus;
  const look = typeof focus === 'string' ? squash(focus).slice(0, 120) : '';
  const look_at = look ? { look_at: look } : {};
  const found = new Map();
  let read = 0;
  for (let start = 0; start < cards.length; start += BATCH) {
    const batch = cards.slice(start, start + BATCH);
    ctx.ui.status(cards.length > BATCH ? tr('正在拿原文给卡片挑刺 {0}/{1}…', start, cards.length) : cards.length > 1 ? tr('正在拿原文给 {0} 张卡挑刺…', cards.length) : tr('正在拿原文给这张卡挑刺…'));
    const passages = [];
    let room = PASSAGES_CHARS;
    const lines = [];
    for (const p of await recall(ctx, state, batch, look)) {
      const line = `[P${passages.length + 1}] (${bookName(state, p.bookmd5)}, p.${p.page}) ${p.text.slice(0, batch.length > 2 ? 360 : 700)}`;
      if (line.length + 1 > room) break;
      room -= line.length + 1;
      passages.push(p);
      lines.push(line);
    }
    read += passages.length;
    const got = await stopped(ctx, what, ctx.ai.run('doubt', {
      cards: batch.map((c, i) => `[C${i + 1}] ${wordsOf(c).slice(0, CARD_CHARS)}${batch.length > 2 ? '' : notesOf(c)}`).join('\n'), passages: lines.join('\n') || '(none)', ...look_at,
    }));
    if (!got) return false;
    for (const line of got.doubts ?? []) {
      // The sentence may have a | of its own (an absolute value): the objection is after the last one.
      const m = /^\s*\[?C(\d+)\]?\s*\|\s*(?:\[?P(\d+)\]?|-)?\s*\|([\s\S]*)\|\s*([\s\S]+)$/.exec(line);
      const card = m && batch[Number(m[1]) - 1];
      const said = m ? squash(m[4]) : '';
      if (!card || !said) continue;
      const from = m[2] ? passages[Number(m[2]) - 1] : undefined;
      const sentence = from && quoted(from.text, m[3]);
      // Its own reasoning is about the card. One that talks of the passages says only that they do not mention it.
      if (!sentence && OF_THE_PASSAGES.test(said)) continue;
      found.set(card.id, [...(found.get(card.id) ?? []), { said, ...(from && sentence ? { from: { bookmd5: from.bookmd5, page: from.page, quote: sentence } } : {}) }]);
    }
  }
  const gaps = selected.length ? [] : await missing(ctx, state, look_at);
  if (!gaps) return false;
  let drafts = 0;
  for (const { cards: made, bookmd5 } of gaps) drafts += (await ctx.propose.cards(made, { attachTo: '__root__', headings: true, inferred: !bookmd5, ...(bookmd5 ? { bookmd5 } : {}) })).placed;
  const looked = all.length > cards.length ? tr('（看了离顶层最近的 {0} 张）', cards.length) : '';
  // What waited on these cards is of an earlier look.
  for (const card of cards) if (found.has(card.id) || waitingOn(card, ctx.pluginId).length) await ctx.cardMeta.set(card.id, MARK, found.get(card.id));
  const doubts = [...found.values()].reduce((n, list) => n + list.length, 0);
  if (!doubts && !drafts) { ctx.ui.status(tr('唱反调：对着 {0} 段原文看过了，没有找到站得住的矛盾或反例', read) + looked); return true; }
  const said = [doubts ? tr('挑出 {0} 处，在右边等你看', doubts) : '', drafts ? tr('{0} 张盲区草稿等你看', drafts) : ''].filter(Boolean).join('，');
  ctx.ui.status(tr('唱反调：{0}{1}', said, looked));
  if (doubts) await ctx.ui.run(`${ctx.pluginId}.${LIST}`, []);
  return true;
}

function waitingOn(card, pluginId) {
  const kept = card.addon?.[pluginId]?.[MARK];
  return Array.isArray(kept) ? kept : [];
}
const waiting = (state, pluginId) =>
  Object.values(state.cards).filter((card) => !card.draft).flatMap((card) => waitingOn(card, pluginId).map((doubt) => ({ card, doubt })));

/** How the list looks: an objection a block, its card above and its sentence below, both to click. */
const STYLE = `
.doubts { display: flex; flex-direction: column; gap: 10px; }
.doubt-all, .doubt-decide { display: flex; gap: 6px; }
.doubt { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 10px 12px; border-radius: var(--mn-r-sm); background: var(--ai-soft); font-size: var(--mn-fs-md); line-height: 1.6; }
.doubt button { height: 26px; font-size: var(--mn-fs-sm); color: var(--ai-strong); }
.doubt .doubt-card, .doubt .doubt-source { height: auto; padding: 0; border: 0; background: none; text-align: left; white-space: normal; line-height: 1.5; color: var(--text-2); }
.doubt .doubt-card { font-weight: 600; }
.doubt .doubt-source { font-size: var(--mn-fs-sm); }
.doubt button:is(.doubt-card, .doubt-source):hover { text-decoration: underline; text-decoration-color: var(--ai-line); }`;

/** The objections that wait, each with its card and its sentence a click away: taken, it is a comment on the card; turned down, it is gone. */
export async function view(ctx, _input, root = document.body) {
  lang = ctx.lang;
  const state = await ctx.read.state();
  const sourceOf = ({ from }) => (from ? tr('《{0}》第 {1} 页：「{2}」', bookName(state, from.bookmd5), from.page, from.quote) : tr('（AI 的推断，没有原文出处）'));
  let left = waiting(state, ctx.pluginId);
  const button = (text, press, cls = '') => { const b = el('button', { type: 'button', class: cls, text }); b.addEventListener('click', press); return b; };
  let busy = false;
  const decide = async (which, take) => {
    if (busy) return;
    busy = true;
    try {
      const offers = which.map(({ card, doubt }) => ({ id: card.id, comment: `${tr('拷问：')}${doubt.said}\n${sourceOf(doubt)}` }));
      const placed = take ? (await ctx.propose.changes(offers)).placed : 0;
      if (take && !placed) { ctx.ui.status(tr('没写上：卡已经不在了，或者已有这条评论')); return; }
      left = left.filter((row) => !which.includes(row));
      for (const id of new Set(which.map(({ card }) => card.id))) {
        const rest = left.filter(({ card }) => card.id === id).map(({ doubt }) => doubt);
        await ctx.cardMeta.set(id, MARK, rest.length ? rest : undefined);
      }
      if (take) ctx.ui.status(tr('加了 {0} 条「拷问」评论（⌘Z 一次撤回）', placed));
      if (left.length) draw(); else ctx.ui.close();
    } finally { busy = false; }
  };
  const draw = () => {
    const rows = left.map((row) => {
      const { card, doubt } = row;
      const name = button(wordsOf(card).slice(0, 40) || tr('（无标题）'), () => void ctx.ui.run('studio.go', [card.id]), 'doubt-card');
      const { from } = doubt;
      const source = from ? button(sourceOf(doubt), () => void ctx.ui.run('studio.go', [], { ...from }), 'doubt-source') : el('div', { class: 'doubt-source', text: sourceOf(doubt) });
      return el('div', { class: 'doubt' }, name, el('div', { text: doubt.said }), source,
        el('div', { class: 'doubt-decide' }, button(tr('采纳'), () => void decide([row], true)), button(tr('不要'), () => void decide([row], false))));
    });
    root.replaceChildren(el('style', { text: STYLE }), el('div', { class: 'doubts' },
      el('div', { class: 'doubt-all' }, button(tr('✓ 全部采纳（{0}）', left.length), () => void decide(left, true), 'primary-ai'), button(tr('全部不要'), () => void decide(left, false))), ...rows));
  };
  if (left.length) draw(); else ctx.ui.close();
}

/** What the map leaves out, against the pages of its documents: drafts, each on the words of its page that name it. */
async function missing(ctx, state, look_at) {
  const books = Object.values(state.documents).filter((d) => !d.run && !d.backingOnly && d.pageCount);
  const share = Math.max(1, Math.floor(MAX_PAGES / Math.max(1, books.length)));
  const places = books.flatMap(({ bookmd5, pageCount }) => Array.from({ length: Math.min(share, pageCount) }, (_, i) => ({ bookmd5, page: 1 + Math.floor((i * pageCount) / Math.min(share, pageCount)) }))).slice(0, MAX_PAGES);
  ctx.ui.status(tr('正在找脑图没讲到的地方…'));
  const pages = (await Promise.all(places.map(async (at) => ({ ...at, text: squash((await ctx.read.pageText(at.page, at.bookmd5)) ?? '').slice(0, 130) })))).filter((p) => p.text.length >= 12);
  if (pages.length < 3) return [];
  const outline = [];
  const walk = (id, depth) => { for (const child of state.children[id] ?? []) { const c = state.cards[child]; if (c && !c.draft) { outline.push(`${'  '.repeat(Math.min(depth, 5))}${wordsOf(c).slice(0, 40)}`); walk(child, depth + 1); } } };
  walk('__root__', 0);
  const got = await stopped(ctx, tr('唱反调'), ctx.ai.run('gaps', { map: outline.join('\n').slice(0, 2000), pages: pages.map((p, i) => `[${i + 1}] (${bookName(state, p.bookmd5).slice(0, 24)}, p.${p.page}) ${p.text}`).join('\n').slice(0, 3800), ...look_at }));
  if (!got) return null;
  return (got.gaps ?? []).slice(0, MAX_GAPS).flatMap((line, i) => {
    const m = /^\s*\[?(\d+)\]?\s*\|([\s\S]*)\|\s*([\s\S]+)$/.exec(line);
    if (!m) return [];
    const at = pages[Number(m[1]) - 1];
    const quote = at && quoted(at.text, m[2]);
    const card = { id: `g${i}`, parentId: null, title: `${tr('盲区：')}${squash(m[3])}` };
    return [at && quote ? { bookmd5: at.bookmd5, cards: [{ ...card, quote, page: at.page }] } : { cards: [card] }];
  });
}
