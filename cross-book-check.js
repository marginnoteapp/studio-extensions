// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 跨书查证 · Cross-book Verify. For the selected card it finds passages in all the books of the study set, the AI picks the
 * 1 to 3 that say something about it, and they land under the card as drafts, each quoting its page.
 */
export const manifest = {
  id: "pg.cross-book-check",
  name: "跨书查证",
  version: "0.2",
  permissions: ["read:map", "read:source", "propose:cards", "ai:fast", "card-meta"],
  contextKeys: { checked: { cardMeta: "checked" } },
  badge: { cardMeta: "checked", text: "已查证", tone: "ai", tooltip: "跨书查证过：出处草稿挂在下面" },
  contributes: {
    commands: [{ id: "check", title: "跨书查证", scope: "card", when: "card.single && !card.draft && !card.isPicture", hint: "在整个学习集的书里找能印证或解释这张卡的原文，做成带出处的草稿" }],
    aiTasks: [{
      id: "pick", scope: "card", tier: "person", output: "fields", trigger: "user", model: "fast",
      prompt: "You help a reader check a card of their mind map against the books of their study set. You get the card, an angle, and numbered passages recalled from the books. Pick the 1 to 3 passages that best answer the angle about the card (none when none does). For each give one line: the passage number, a short card title (one statement, written in the same language as the card's title even when the passage is in another language), and one sentence copied exactly from that passage that states it — joined by |, like 2|title|sentence.",
      fields: { picks: "string[]" }, required: ["picks"], inputs: { angle: "string", passages: "string" }
    }]
  }
};

// To change: the angles offered (more than one, and the person picks), the drafts' title prefix, and how many.
const PARAMS = {"angles": [{"id": "support", "label": "找印证", "hint": "别的书怎么说它", "prompt": "Which passages support or explain the card (evidence, definition, mechanism)?"}], "titlePrefix": "none", "maxCards": 3}; // @params
const MAX = Math.max(1, Math.min(6, Number(PARAMS.maxCards) || 3));
let EN = false;
const L = (zh, en) => (EN ? en : zh);
// The shipped angles read in English in the English UI (an angle the person changed is shown as written).
const ANGLE_TEXT = {"support":["找印证","别的书怎么说它","Find support","What other books say about it"]};
const angleText = (a) => { const t = ANGLE_TEXT[a.id]; return EN && t && a.label === t[0] && a.hint === t[1] ? { label: t[2], hint: t[3] } : { label: a.label, hint: a.hint }; };

// The AI's sentence as the passage has it: spaces and a hyphen at a line break do not count, so
// "learning" finds "learn- ing"; what comes back is the passage's own words (what the page has).
function locate(text, said) {
  const keep = [];
  let flat = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/\s/.test(c) || (c === "-" && /\s/.test(text[i + 1] || ""))) continue;
    flat += c.toLowerCase();
    keep.push(i);
  }
  const want = said.replace(/\s+/g, "").toLowerCase();
  const at = want ? flat.indexOf(want) : -1;
  return at < 0 ? null : text.slice(keep[at], keep[at + want.length - 1] + 1);
}

export async function run(ctx, input) {
  EN = ctx.lang === 'en';
  const card = input.card;
  if (!card) return;
  // One angle: nothing to pick.
  const angle = PARAMS.angles.length === 1 ? PARAMS.angles[0].id : await ctx.ui.pick(card.id, PARAMS.angles.map((a) => ({ id: a.id, ...angleText(a) })));
  const chosen = PARAMS.angles.find((a) => a.id === angle);
  if (!chosen) return;
  const state = await ctx.read.state();
  // The book's short name: its file name before 「:」 or 「 - 」 (「Task Rebalancing」).
  const shortName = (md5) => {
    const doc = state.documents && state.documents[md5];
    return doc ? String(doc.name || "").replace(/\.pdf$/i, "").split(/\s*[:：]\s*|\s+-\s+|-\s+/)[0].trim().slice(0, 28) : "";
  };
  const prefixFor = (md5) => {
    const p = PARAMS.titlePrefix;
    if (!p || p === "none") return "";
    if (p === "docShort") { const n = shortName(md5); return n ? "[" + n + "] " : ""; }
    // A prefix of the person's own words is kept apart from the title.
    const own = String(p);
    return /[\s:：\]】)）·|\-]$/.test(own) ? own : own + " ";
  };
  const ancestors = [];
  const seen = new Set([card.id]);
  let cursor = card.id;
  while (ancestors.length < 4) {
    const pid = Object.keys(state.children || {}).find((p) => p !== "__root__" && (state.children[p] || []).includes(cursor));
    if (!pid || seen.has(pid)) break;
    seen.add(pid);
    if (state.cards && state.cards[pid]) ancestors.unshift(state.cards[pid]);
    cursor = pid;
  }
  const own = card.excerpt && card.excerpt.kind === "text" ? card.excerpt.text : (card.text || "");
  let parentText = "";
  if (!own) {
    for (let i = ancestors.length - 1; i >= 0; i--) {
      const a = ancestors[i];
      const t = a.excerpt && a.excerpt.kind === "text" ? a.excerpt.text : (a.text || "");
      if (t.trim()) { parentText = t.trim().slice(0, 120); break; }
    }
  }
  const chain = ancestors.slice(-3).map((a) => a.title).filter(Boolean);
  const query = chain.concat([card.title, own || parentText]).filter(Boolean).join(" ").slice(0, 320);
  const found = await ctx.read.retrieve(query, { sources: ["docs"], excludeCardIds: [card.id].concat(ancestors.map((a) => a.id)), limit: 6 });
  const hits = found.hits.filter((h) => h.source === "docs");
  if (!hits.length) { ctx.ui.status(L("学习集的书里没找到相关原文", "No related passages found in the books of this study set") + (found.indexing ? L("（索引还在建，稍后再试）", " (the index is still building; try again later)") : "")); return; }
  const passages = hits.map((h, i) => "[" + (i + 1) + "] " + h.text).join("\n").slice(0, 3800);
  const anglePrompt = (chain.length ? "Branch path: " + chain.concat([card.title]).join(" > ") + "\n" : "") + chosen.prompt + "\nPick at most " + MAX + " passages." + (EN ? "\nWrite each card title in English (the quoted sentence stays exactly as in the passage)." : "");
  const answer = await ctx.ai.run("pick", { cardId: card.id, angle: anglePrompt, passages });
  const cards = [];
  for (const line of answer.picks) {
    if (cards.length >= MAX) break;
    const parts = line.split("|");
    const hit = hits[Number(parts[0]) - 1];
    const title = (parts[1] || "").trim();
    if (!hit || !title) continue;
    const said = (parts.slice(2).join("|") || "").trim();
    // The AI's sentence as the passage has it; else the passage's own first line.
    const quote = (said.length >= 8 && locate(hit.text, said)) || hit.quote;
    cards.push({ id: "c" + cards.length, parentId: null, title: prefixFor(hit.bookmd5) + title, quote, page: hit.page, bookmd5: hit.bookmd5 });
  }
  if (!cards.length) { ctx.ui.status(L("AI 没挑出能回答这个角度的原文", "The AI found no passage that answers this angle")); return; }
  const report = await ctx.propose.cards(cards, { attachTo: card.id });
  if (report.placed) await ctx.cardMeta.set(card.id, "checked", true);
  // A copy under another name says its own.
  const name = EN && manifest.name === '跨书查证' ? "Cross-book Verify" : manifest.name;
  ctx.ui.status(L(name + "：" + report.placed + " 张带出处的草稿" + (report.refused.length ? "，" + report.refused.length + " 张没放" : "") + "（⌘Z 整批撤销）",
    name + ": " + report.placed + " draft" + (report.placed === 1 ? "" : "s") + " with sources" + (report.refused.length ? ", " + report.refused.length + " not placed" : "") + " (⌘Z undoes the whole batch)"));
}
