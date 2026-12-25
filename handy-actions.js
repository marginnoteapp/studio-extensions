// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 常用动作 · Handy actions. Three buttons for the selected cards: merge them into the first, copy them and all under them as a
 * Markdown outline, or mark them as key (yellow, #重点, into the review deck). No AI.
 */
export const manifest = {
  id: "pg.handy-actions",
  name: "常用动作",
  version: "0.1",
  permissions: ["read:map", "apply:cards", "review-deck", "export"],
  contributes: {
    commands: [
      { id: "merge", title: "合并选中的卡", scope: "card", when: "multi.count >= 2", hint: "其余卡的摘录和评论并入第一张（⌘Z 撤销）" },
      { id: "markdown", title: "复制为 Markdown", scope: "card", hint: "选中的卡和下面的全部内容，按大纲复制" },
      { id: "star", title: "标成重点", scope: "card", hint: "标黄、加 #重点、加入复习" }
    ]
  }
};

const ROOT = "__root__";
const YELLOW = 4;
const TAG = "#重点";
const HAS_TAG = /#重点(?![\p{L}\p{N}_])/u;
const HEADING_LEVELS = 3; // deeper cards become nested bullets

export async function run(ctx, input) {
  const L = (zh, en) => (ctx.lang === "en" ? en : zh);
  const picked = [];
  for (const id of input.selected || []) {
    const card = await ctx.read.card(id);
    if (card && !card.draft) picked.push(card); // drafts are left alone
  }
  if (!picked.length) {
    await ctx.ui.status(L("先选中卡片（草稿卡不处理）", "Select a card first (drafts are left alone)"));
    return false;
  }
  if (input.commandId === "merge") return merge(ctx, L, picked);
  if (input.commandId === "markdown") return copyMarkdown(ctx, L, picked);
  if (input.commandId === "star") return star(ctx, L, picked);
  return false;
}

// 1. Everything into the first card, in map order.
async function merge(ctx, L, picked) {
  if (picked.length < 2) {
    await ctx.ui.status(L("至少选两张卡才能合并", "Select at least two cards to merge"));
    return false;
  }
  const [first, ...others] = picked;
  let done = 0;
  for (const card of others) {
    if (await ctx.apply.card(card.id, { mergeInto: first.id })) done++;
  }
  const left = others.length - done;
  await ctx.ui.status(L(
    "已把 " + done + " 张卡并入第一张" + (left ? "，" + left + " 张没有合并" : ""),
    "Merged " + done + " card(s) into the first" + (left ? ", " + left + " not merged" : "")
  ));
  return done > 0;
}

// 2. An outline of each selected card and everything under it.
async function copyMarkdown(ctx, L, picked) {
  const state = await ctx.read.state();
  const cards = state.cards || {};
  const children = state.children || {};
  const out = [];
  const seen = new Set();
  let count = 0;

  const linesOf = (s) => String(s || "").replace(/\r\n?/g, "\n").trim().split("\n");

  // A block is followed by a blank line, so a quote never swallows what comes next.
  const block = (lines, indent) => {
    for (const line of lines) out.push(line ? indent + line : "");
    out.push("");
  };
  const quote = (text, indent) => block(linesOf(text).map((l) => (l ? "> " + l : ">")), indent);
  const bullet = (text, indent) => {
    const [head, ...rest] = linesOf(text);
    block(["- " + head, ...rest.map((l) => (l ? "  " + l : ""))], indent);
  };

  // A card's own content; a card merged into it (MN keeps it as a comment) is written in place.
  const content = (card, indent, merged) => {
    const x = card.excerpt;
    if (x && x.kind === "text" && x.text) quote(x.text, indent);
    else if (x && x.kind === "image") quote(L("［图片摘录］", "[picture excerpt]"), indent);
    if (card.text && card.text.trim()) block(linesOf(card.text), indent);
    for (const m of card.comments || []) {
      if (m.kind === "text" && m.text && m.text.trim()) bullet(m.text, indent);
      else if (m.kind === "image") bullet(L("［图片］", "[picture]"), indent);
      else if (m.kind === "ink") bullet(L("［手写］", "[handwriting]"), indent);
      else if (m.kind === "merged") {
        const inner = typeof m.card === "string" ? cards[m.card] : m.card;
        if (!inner || merged.has(inner)) continue;
        merged.add(inner);
        if (inner.title && inner.title.trim()) bullet(inner.title, indent);
        content(inner, indent, merged);
      }
    }
  };

  const walk = (card, depth) => {
    if (seen.has(card.id)) return;
    seen.add(card.id);
    count++;
    const title = linesOf(card.title).join(" ") || L("（无标题）", "(untitled)");
    let indent = "";
    if (depth < HEADING_LEVELS) {
      block(["#".repeat(depth + 1) + " " + title], "");
    } else {
      const pad = "  ".repeat(depth - HEADING_LEVELS);
      block(["- " + title], pad);
      indent = pad + "  ";
    }
    content(card, indent, new Set([card]));
    for (const id of children[card.id] || []) {
      const child = cards[id];
      if (child && !child.draft && id !== ROOT) walk(child, depth + 1);
    }
  };

  for (const card of picked) walk(card, 0);

  const copied = await ctx.ui.copyText(out.join("\n").trim() + "\n");
  await ctx.ui.status(copied
    ? L("已复制 " + count + " 张卡的 Markdown", "Copied " + count + " card(s) as Markdown")
    : L("没有复制到剪贴板，请再点一次", "Nothing was copied; click again"));
  return copied;
}

// 3. Yellow, tagged, in the review deck: the person's own decisions, so they land at once.
async function star(ctx, L, picked) {
  let changed = 0;
  for (const card of picked) {
    const change = {};
    if (card.color !== YELLOW) change.color = YELLOW;
    const tagged = (card.comments || []).some((m) => m.kind === "text" && HAS_TAG.test(m.text || ""));
    if (!tagged) change.comment = TAG;
    if (Object.keys(change).length && (await ctx.apply.card(card.id, change))) changed++;
  }
  const joined = await ctx.review.join(picked.map((c) => c.id));
  await ctx.ui.status(L(
    "标成重点：" + picked.length + " 张卡" + (joined ? "，" + joined + " 张新加入复习" : ""),
    "Marked " + picked.length + " card(s) as key" + (joined ? ", " + joined + " added to review" : "")
  ));
  return changed > 0 || joined > 0;
}
