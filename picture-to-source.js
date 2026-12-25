// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 图找原文 · Picture to Source. The AI reads the picture or handwriting on the selected card, says in a few keywords what it
 * is about, and the passages of the books that explain it land under the card as drafts, each quoting its page.
 */
export const manifest = {
  id: "pg.picture-to-source",
  name: "图找原文",
  version: "0.1",
  permissions: ["read:map", "read:source", "propose:cards", "ai:fast"],
  contributes: {
    commands: [{ id: "find", title: "图找原文", scope: "card", when: "card.single && !card.draft && card.isPicture", hint: "看这张卡上的图或手写，在学习集的书里找到它讲的那段原文" }],
    aiTasks: [{
      id: "read_picture", scope: "card", tier: "person", output: "fields", trigger: "user", model: "fast",
      prompt: "The picture is from a reader's card: a figure, a photo of a page, or their handwriting. Read it. Give 3 to 5 search keywords: the terms the book's prose would use when it explains this (not just the labels drawn inside the figure), in the language written in the picture or the card, and one sentence: what the picture is about, as a question the book would answer.",
      fields: { keywords: "string[]", intent: "string" }, required: ["keywords"], inputs: { picture: "image" }
    }]
  }
};

let EN = false;
const L = (zh, en) => (EN ? en : zh);

// The sentence of a found passage that names the most keywords: the quote, as the book has it.
function sentence(text, keywords) {
  const words = keywords.map((k) => k.toLowerCase()).filter((k) => k.length > 1);
  let best = null, score = 0;
  for (const s of text.split(/(?<=[.!?])\s+|(?<=[。！？])/)) {
    const flat = s.replace(/\s+/g, " ").toLowerCase();
    const n = words.filter((w) => flat.includes(w)).length;
    if (n > score && s.length <= 400) { best = s.trim(); score = n; }
  }
  return best;
}

// Prose, not a figure's labels or a byline: it has the small words sentences are made of.
function prose(s) {
  return /\b(the|of|is|are|and|to|in|we|that|this|for|with|by)\b/i.test(s) || /[的是了在和与，]|[\u4e00-\u9fff]{8}/.test(s);
}

export async function run(ctx, input) {
  EN = ctx.lang === 'en';
  const card = input.card;
  if (!card) return;
  const pictures = await ctx.read.cardPictures(card.id);
  if (!pictures.length) { ctx.ui.status(L("这张卡上没有图片或手写", "This card has no picture or handwriting")); return; }
  ctx.ui.status(L("AI 在看图…", "AI is looking at the picture…"));
  const seen = await ctx.ai.run("read_picture", { cardId: card.id, picture: pictures[0].dataUrl });
  const kw = seen.keywords.join(L("、", ", "));
  const query = [seen.intent || ""].concat(seen.keywords).join(" ").slice(0, 300);
  const found = await ctx.read.retrieve(query, { sources: ["docs"], excludeCardIds: [card.id], limit: 5 });
  const hits = found.hits.filter((h) => h.source === "docs");
  if (!hits.length) { ctx.ui.status(L("认出了「" + kw + "」，但书里没找到" + (found.indexing ? "（索引还在建）" : ""), "Recognised \"" + kw + "\", but found nothing in the books" + (found.indexing ? " (the index is still building)" : ""))); return; }
  const cards = [];
  for (const h of hits) {
    if (cards.length === 3) break;
    const said = sentence(h.text, seen.keywords) || h.quote;
    if (said.replace(/\s+/g, "").length < 16 || !prose(said)) continue; // a figure's own labels, not a passage
    if (cards.some((c) => c.quote === said)) continue;
    cards.push({ id: "s" + cards.length, parentId: null, title: said.replace(/\s+/g, " ").slice(0, 28), quote: said, page: h.page, bookmd5: h.bookmd5 });
  }
  if (!cards.length) { ctx.ui.status(L("认出了「" + kw + "」，但书里只找到图上的字", "Recognised \"" + kw + "\", but the books only have the words from the figure")); return; }
  const report = await ctx.propose.cards(cards, { attachTo: card.id });
  ctx.ui.status(L("图找原文：认出「" + kw + "」，" + report.placed + " 段原文做成草稿（⌘Z 整批撤销）", "Picture to Source: recognised \"" + kw + "\"; " + report.placed + " passage" + (report.placed === 1 ? "" : "s") + " made into drafts (⌘Z undoes the whole batch)"));
}
