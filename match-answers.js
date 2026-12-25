// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 配答案 · Match Answers, for a question book and its answer book. Each question she has a card of gets its answer:
 * folded on the page under the question, with a band to work in if she wants one, or on the back of the card.
 *
 * Which answer is whose goes by the numbers the two books print, not by counting: an answer missing in between, or
 * numbers that begin again with each chapter, move nothing onto the wrong question. Where the numbers leave two answers
 * possible, neither is put in and she is told which questions are left.
 */

/** What it says, in Chinese, with the English of it; `{0}` is filled in, `{0|card|cards}` goes by the number. */
const EN = {
  '先选好题目和答案各在哪本书的哪几页': 'Choose the book and pages of the questions and of the answers first',
  '配答案：正在读书 {0}/{1} 页…': 'Match Answers: reading page {0} of {1}…',
  '这几页上还没有题卡：先用「按页拆卡」把题拆成卡，再来配答案': 'No question cards on these pages yet: make them with "Split by page" first, then match the answers',
  '答案册的这几页还没有识别出文字，没法配': 'These pages of the answer book have no recognized text yet',
  '答案册的这几页里没认出一条条的答案。它的答案有特别的开头时，到 扩展管理 › 配答案 › 设置 里写上': 'No separate answers found on these pages of the answer book. If its answers start in their own way, add that in Extensions › Match Answers › Settings',
  '两边没有能对上的题号：题卡 {0} 张，答案 {1} 条，数目也不一样，所以一张都没配。把两边的页码选成同一章再试': 'The question numbers do not match, and neither do the counts ({0} question {0|card|cards}, {1} {1|answer|answers}), so none was matched. Choose pages of the same chapter in both and try again',
  '答案': 'Answer',
  '、': ', ',
  ' 等 {0} 题': ' ({0} in all)',
  '第 {0} 题': 'question {0}',
  '{0} 题配上了答案（一次 ⌘Z 撤销）': '{0} {0|question|questions} matched (one ⌘Z undoes it)',
  '{0} 题本来就有答案': '{0} {0|question|questions} already had an answer',
  '答案册里没找到：{0}': 'Not found in the answer book: {0}',
  '题号有重复、说不准是哪一条的没有配：{0}。把两边选成同一章再配一次': 'Numbers that repeat, so left unmatched: {0}. Choose the same chapter in both and run it again',
  '没放进去：{0}': 'Could not be placed: {0}',
  '有 {0} 页还没识别出文字': '{0} {0|page has|pages have} no recognized text yet',
  '答案册没有「答案」「解」这样的开头，是按题号分的': 'The answer book has no "Answer" or "Solution" headings, so it was split by question number',
  '没有要配的': 'Nothing to match',
};
let lang = 'zh';
const tr = (zh, ...values) => (lang === 'en' ? EN[zh] : zh).replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => (one === undefined ? values[i] : Number(values[i]) === 1 ? one : many));

const MATCH_ANSWERS_ID = 'pg.match-answers';

export const manifest = {
  id: MATCH_ANSWERS_ID,
  name: '配答案',
  version: '0.1.0',
  permissions: ['read:map', 'read:source', 'propose:changes', 'apply:cards'],
  contributes: {
    commands: [{
      id: 'match', title: '配答案…', scope: 'set', hint: '按题号，把答案册里的答案配给每张题卡',
      options: [
        { id: 'questions', label: '题目在', kind: 'pages' },
        { id: 'answers', label: '答案在', kind: 'pages' },
        { id: 'where', label: '答案放', kind: 'choice', choices: [
          { value: 'band', label: '书页上，题目下面，留一块写字的地方' },
          { value: 'page', label: '书页上，题目下面' },
          { value: 'card', label: '题卡背面（只放文字）' },
        ] },
      ],
    }],
    settings: [
      { id: 'heads', label: '答案开头的字样', kind: 'text', placeholder: '答案册写法特别时填，几个用空格隔开' },
      { id: 'height', label: '写字的地方多高', kind: 'number', min: 80, max: 1200, value: 300 },
    ],
  },
};

const HEADS = ['答案', '解析', '详解', '解答', '解', 'Solution', 'Answer', 'Proof'];

/** The number a line opens with, as a book prints a question's: 「12.」 「第 12 题」 「练习 1.2」 「题3」 「Q4」. Not 「(2)」 (a part of one), not 「1.1」 (a section). */
function numberOf(text) {
  const t = text.trim();
  const named = /^[【[]?\s*(?:第\s*(\d{1,4})\s*[题題]|(?:练习|練習|习题|習題|例题|例題|例|题目|题|題|问题|Question|Exercise|Problem|Example|Q)\s*[.．]?\s*(\d{1,4}(?:[.．\-–]\d{1,3}){0,2}))/i.exec(t);
  if (named) return (named[1] ?? named[2]).replace(/[．–-]/g, '.');
  const plain = /^(\d{1,3})\s*(?:[.．、)）]\s*(?!\d)|(?=[【〖[])|\s+(?=[㐀-鿿]))/.exec(t);
  return plain ? String(Number(plain[1])) : '';
}

/** 「(12) 设…」: a question's number in a few books, a question's part in most. Only where nothing else is numbered. */
const inBrackets = (text) => /^[(（]\s*(\d{1,3})\s*[)）]/.exec(text.trim())?.[1] ?? '';

/** 「第一章 …」, 「二、填空题」: a heading of the book, not a line of a question or an answer. */
const isChapter = (text) => text.length <= 40 && (/^第\s*[一二三四五六七八九十\d]{1,3}\s*(?:[章节節部编編]|部分|单元)/.test(text) || /^[一二三四五六七八九十]{1,3}\s*[、.．]\s*\S{0,12}[题題](?:$|[\s（(])/.test(text));

/** Where an answer's own heading is on a line: 「【答案】」 anywhere, 「解：」 at its start or right after the number, 「11. 答案 A」. */
function headingOf(heads) {
  const any = heads.map((h) => h.replace(/[:：【】[\]\s]/g, '')).filter(Boolean).sort((a, b) => b.length - a.length).map((h) => h.replace(/[.*+?^$(){}|\\]/g, '\\$&')).join('|');
  const boxed = new RegExp(`[【〖[]\\s*(?:${any})\\s*[】〗\\]]`, 'i');
  const opens = new RegExp(`^\\s*(?:第?\\s*[(（]?\\s*(?:[题題]|Q(?:uestion)?|Exercise|Problem|练习|练習|习题)?\\s*\\d{1,4}(?:[.．]\\d{1,3})*\\s*[)）]?\\s*[题題]?\\s*[.．、:：]?\\s*)?(?:${any})\\s*[:：.．]`, 'i');
  // 「11. 答案 A」: after its number the word needs no mark, only to stand by itself (「1. 解方程」 does not).
  const bare = new RegExp(`^\\s*\\d{1,4}\\s*[.．、]?\\s*(?:${any})(?=\\s|[A-H]|$)`, 'i');
  return (text) => boxed.test(text) || opens.test(text) || bare.test(text);
}

/** The lines without what every page has: the running header and footer, page numbers, a stamp, a tab down the outer edge. */
function withoutFurniture(pages) {
  const key = (l) => l.text.replace(/\d+/g, '#').replace(/\s+/g, '');
  const atEdge = (l, height) => l.y < height * 0.1 || l.y + l.height > height * 0.9;
  const seen = new Map();
  for (const { lines, height } of pages) for (const k of new Set(lines.map((l) => `${key(l)}|${atEdge(l, height) ? 'edge' : Math.round(l.y / 4)}`))) seen.set(k, (seen.get(k) ?? 0) + 1);
  return pages.flatMap(({ lines, height, width }) => lines.filter((l) => {
    if (l.width < width * 0.05 && (l.x + l.width < width * 0.1 || l.x > width * 0.9)) return false;
    const edge = atEdge(l, height);
    if (edge && /^[\s·•\-—–|.]*(?:第|p\.?|page)?\s*\d{1,4}\s*(?:页|頁|\/\s*\d+)?[\s·•\-—–|.]*$/i.test(l.text)) return false;
    return (seen.get(`${key(l)}|${edge ? 'edge' : Math.round(l.y / 4)}`) ?? 0) < (edge ? 2 : 3) || !!numberOf(l.text);
  }));
}

/**
 * The answers of a book: from a heading of an answer (【答案】, 解：) under a number, else, in a book without such
 * headings, from each number, to where the next question's part begins. A step 「1.」 inside an answer has no heading.
 */
function answersIn(lines, heads) {
  const isHead = headingOf(heads);
  const headed = lines.some((l) => isHead(l.text));
  const bracketed = !lines.some((l) => numberOf(l.text));
  const read = (text) => (bracketed ? inBrackets(text) : numberOf(text));
  const found = [];
  if (!headed) {
    lines.forEach((l, i) => { const number = read(l.text); if (number) found.push({ number, at: i, begins: i }); });
  } else {
    let number = '';
    let begins = -1;
    let answered = false;
    // A book that numbers nothing has one heading, the first of its kinds, to an answer.
    const numbered = lines.some((l) => read(l.text));
    const kind = numbered ? null : headingOf([heads.find((h) => lines.some((l) => headingOf([h])(l.text)))]);
    lines.forEach((l, i) => {
      const own = read(l.text);
      if (own) { number = own; begins = i; answered = false; }
      if (kind ? !kind(l.text) : !isHead(l.text) || answered) return;
      // The number stands right above its heading, or the question is printed again between the two.
      found.push({ number, at: begins >= 0 && i - begins === 1 ? begins : i, begins: begins >= 0 ? begins : i });
      answered = true;
    });
  }
  return { headed, answers: found.map((a, k) => {
    // The heading of the next chapter is no part of the last answer before it.
    let until = found[k + 1]?.begins ?? lines.length;
    while (until - 1 > a.at && isChapter(lines[until - 1].text)) until--;
    return { number: a.number, at: a.at, until };
  }) };
}

/**
 * Which of `b` each of `a` is, both in book order: the longest run of equal numbers the two have in common. -1 where
 * there is none, -2 where the numbers alone leave more than one possible.
 */
function alignNumbers(a, b) {
  const [n, m] = [a.length, b.length];
  const table = () => Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  const [head, tail] = [table(), table()];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) head[i + 1][j + 1] = a[i] && a[i] === b[j] ? head[i][j] + 1 : Math.max(head[i][j + 1], head[i + 1][j]);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) tail[i][j] = a[i] && a[i] === b[j] ? tail[i + 1][j + 1] + 1 : Math.max(tail[i + 1][j], tail[i][j + 1]);
  const best = head[n][m];
  return a.map((number, i) => {
    const fits = [];
    for (let j = 0; j < m && fits.length < 2; j++) if (number && number === b[j] && head[i][j] + 1 + tail[i + 1][j + 1] === best) fits.push(j);
    if (!fits.length) return number && b.includes(number) ? -2 : -1;
    for (let j = 0; j <= m; j++) if (head[i][j] + tail[i + 1][j] === best) return -2;
    return fits.length === 1 ? fits[0] : -2;
  });
}

/** The question cards on her pages, in the book's order. An excerpt with no number is none, unless no card has one. */
function questionsOf(cards, pick, lines, heights) {
  const all = cards.flatMap((card) => {
    const ex = card.excerpt;
    if (card.draft || !ex || ex.bookmd5 !== pick.bookmd5 || ex.startPage < pick.from || ex.startPage > pick.to) return [];
    const words = (ex.kind === 'text' ? ex.text : ex.ocrText) ?? '';
    const boxes = (ex.rects ?? []).filter((r) => r.page === ex.startPage).map((r) => r.rect);
    const height = heights.get(ex.startPage) ?? 0;
    const top = boxes.length ? height - Math.max(...boxes.map((b) => b.y + b.height)) : 0;
    const left = boxes.length ? Math.min(...boxes.map((b) => b.x)) : 0;
    // The line her mark begins on: of those as high, the one it covers.
    const near = lines.map((l, i) => ({ i, off: l.page === ex.startPage ? Math.abs(l.y - top) * 4 + (left > l.x + l.width ? left - l.x - l.width : Math.max(0, l.x - left)) : Infinity })).reduce((x, y) => (y.off < x.off ? y : x), { i: -1, off: Infinity });
    const line = near.off < 60 ? near.i : -1;
    const number = numberOf(words) || (line >= 0 ? numberOf(lines[line].text) : '') || numberOf(card.title) || inBrackets(words);
    return [{ card, number, line: line >= 0 ? line : lines.findIndex((l) => l.page >= ex.startPage) }];
  }).sort((x, y) => x.line - y.line);
  const numbered = all.filter((q) => q.number);
  return numbered.length ? numbered : all;
}

/** Where a question ends on its page, when her mark covers only its beginning: its last line before the next one. */
function endOfQuestion(lines, from, page, bottom, height) {
  if (from < 0) return undefined;
  let last = from;
  for (let i = from + 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.page !== page || numberOf(l.text) || isChapter(l.text) || /^\d+[.．]\d+\s/.test(l.text)) break;
    last = i;
  }
  const { text: _text, page: _page, ...line } = lines[last];
  return line.y + line.height > height - bottom + 2 ? { page, line } : undefined;
}

/** The words of an answer as paragraphs: a line that runs to the edge of its column (among `book`) goes on in the next one. */
function paragraphs(lines, book = lines) {
  let out = '';
  lines.forEach((l, i) => {
    const before = lines[i - 1];
    if (!before) { out = l.text; return; }
    const column = book.filter((o) => o.page === before.page && o.x < before.x + before.width && o.x + o.width > before.x);
    const edge = Math.max(...column.map((o) => o.x + o.width));
    const goesOn = before.width > before.height * 8 && before.x + before.width > edge - before.height * 1.5;
    const gap = /[\w,.;:)]$/.test(out) && /^[\w(]/.test(l.text) ? ' ' : '';
    out += (goesOn ? gap : '\n') + l.text;
  });
  return out.trim();
}

const plainLine = ({ x, y, width, height }) => ({ x, y, width, height });
const hasAnswer = (card, parts) => parts.some((p) => /^(?:答案|解析|Answer|Solution)$/i.test(p.label.trim())) || card.comments.some((c) => c.kind === 'merged' && /^\s*[【[]?\s*(?:答案|解析|Answer|Solution)/i.test(c.card.title));

export async function run(ctx, input) {
  lang = ctx.lang;
  const args = (input.args ?? {});
  const { questions: q, answers: a } = args;
  if (!q || !a) { ctx.ui.status(tr('先选好题目和答案各在哪本书的哪几页')); return false; }
  const where = args.where ?? 'band';
  const own = String(input.settings?.heads ?? '').split(/[\s,，、]+/).filter(Boolean);
  const total = q.to - q.from + a.to - a.from + 2;
  let done = 0;
  const heights = new Map();
  const unread = [];
  const read = async (pick) => {
    const pages = [];
    for (let page = pick.from; page <= pick.to; page++) {
      if (done++ % 10 === 0 && total > 20) ctx.ui.status(tr('配答案：正在读书 {0}/{1} 页…', done, total));
      const got = await ctx.read.pageLines(page, pick.bookmd5);
      if (got?.unrecognised) unread.push(page);
      if (!got) continue;
      if (pick === q) heights.set(page, got.height);
      pages.push({ lines: got.lines.map((l) => ({ ...l, page })), height: got.height, width: got.width });
    }
    return withoutFurniture(pages);
  };
  const questionLines = await read(q);
  const answerLines = await read(a);
  const state = await ctx.read.state();
  const questions = questionsOf(Object.values(state.cards), q, questionLines, heights);
  if (!questions.length) { ctx.ui.status(tr('这几页上还没有题卡：先用「按页拆卡」把题拆成卡，再来配答案')); return false; }
  const { answers, headed } = answersIn(answerLines, [...own, ...HEADS]);
  if (!answers.length) {
    ctx.ui.status(unread.length ? tr('答案册的这几页还没有识别出文字，没法配') : tr('答案册的这几页里没认出一条条的答案。它的答案有特别的开头时，到 扩展管理 › 配答案 › 设置 里写上'));
    return false;
  }
  const byNumber = questions.some((x) => x.number) && answers.some((x) => x.number);
  if (!byNumber && questions.length !== answers.length) {
    ctx.ui.status(tr('两边没有能对上的题号：题卡 {0} 张，答案 {1} 条，数目也不一样，所以一张都没配。把两边的页码选成同一章再试', questions.length, answers.length));
    return false;
  }
  const pairs = byNumber ? alignNumbers(questions.map((x) => x.number), answers.map((x) => x.number)) : questions.map((_, i) => i);
  const missing = questions.filter((_, i) => pairs[i] === -1);
  const unsure = questions.filter((_, i) => pairs[i] === -2);
  const matched = questions.flatMap((x, i) => (pairs[i] >= 0 ? [{ ...x, answer: answers[pairs[i]] }] : []));

  let put = 0;
  let already = 0;
  const failed = [];
  if (where === 'card') {
    for (const { card, answer } of matched) {
      if (hasAnswer(card, await ctx.read.parts(card.id))) { already++; continue; }
      const text = paragraphs(answerLines.slice(answer.at, answer.until), answerLines);
      if (await ctx.apply.card(card.id, { back: `【${tr('答案')}】\n${text}` })) put++;
    }
  } else if (matched.length) {
    const height = Number(input.settings?.height) || 300;
    const answered = new Set((state.inserts ?? []).filter((i) => i.kind === 'embed').map((i) => i.host));
    already = matched.filter((m) => answered.has(m.card.id)).length;
    const offers = matched.filter((m) => !answered.has(m.card.id)).map(({ card, line, answer }) => {
      const last = answerLines[answer.until - 1];
      const ex = card.excerpt;
      const boxes = (ex.rects ?? []).filter((r) => r.page === ex.startPage).map((r) => r.rect);
      const after = ex.startPage === ex.endPage && boxes.length ? endOfQuestion(questionLines, line, ex.startPage, Math.min(...boxes.map((b) => b.y)), heights.get(ex.startPage) ?? 0) : undefined;
      const from = answerLines[answer.at];
      return {
        id: card.id,
        ...(where === 'band' ? { blank: { height, ...(after ? { after } : {}) } } : {}),
        embed: {
          bookmd5: a.bookmd5, from: { page: from.page, line: plainLine(from) },
          // Its own last line, not 「before the next answer」: the page's footer is between the two.
          to: { page: last.page, line: plainLine(last) },
          ...(after ? { after } : {}),
        },
      };
    });
    const report = offers.length ? await ctx.propose.changes(offers) : { placed: 0, refused: [] };
    put = report.placed;
    for (const r of report.refused) failed.push(r.title);
  }
  const names = (list) => list.slice(0, 4).join(tr('、')) + (list.length > 4 ? tr(' 等 {0} 题', list.length) : '');
  const called = (x) => (x.number ? tr('第 {0} 题', x.number) : x.card.title.slice(0, 16));
  ctx.ui.status([
    put ? tr('{0} 题配上了答案（一次 ⌘Z 撤销）', put) : '',
    already ? tr('{0} 题本来就有答案', already) : '',
    missing.length ? tr('答案册里没找到：{0}', names(missing.map(called))) : '',
    unsure.length ? tr('题号有重复、说不准是哪一条的没有配：{0}。把两边选成同一章再配一次', names(unsure.map(called))) : '',
    failed.length ? tr('没放进去：{0}', names(failed)) : '',
    unread.length ? tr('有 {0} 页还没识别出文字', unread.length) : '',
    !headed && put ? tr('答案册没有「答案」「解」这样的开头，是按题号分的') : '',
  ].filter(Boolean).join('；') || tr('没有要配的'));
  return put > 0;
}
