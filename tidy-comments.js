// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 评论整理 · Tidy comments. Of the selected card: repeated comments go, the text comments become one, its #tags stand together on
 * the last line, and an empty title takes the first line. On one comment she picked: that one goes to the top.
 * No AI; each is one ⌘Z.
 */
export const manifest = {
  id: "pg.tidy-comments",
  name: "评论整理",
  version: "0.1",
  permissions: ["apply:cards"],
  contributes: {
    commands: [{
      id: "tidy",
      title: "评论整理",
      scope: "card",
      when: "card.single && !card.draft",
      hint: "去掉重复评论，文字评论合成一条，标签放到最后一行"
    }, {
      // On the small bar of a comment she picked on an open card (the contract: A COMMENT SHE PICKED).
      id: "first",
      title: "放到最前",
      scope: "comment",
      hint: "这条评论挪到第一条"
    }]
  }
};

// A tag is a whole word starting with one '#': "C#", "page#3" and "http://x/#a" are not tags,
// nor is a markdown heading ("# Title", "## Title").
const isTag = (word) => /^#[^#\s]+$/.test(word);

// What the card's text comments become: exact duplicates gone, one line per line,
// every tag once on the last line. `first` is the first line that is not only tags.
function tidy(texts) {
  const lines = [];
  const tags = new Set();
  for (const text of new Set(texts)) {
    for (const line of text.split(/\r\n|\r|\n/)) {
      if (!line.trim()) continue;
      const words = line.trim().split(/\s+/);
      if (!words.some(isTag)) { lines.push(line.trimEnd()); continue; }
      for (const word of words) if (isTag(word)) tags.add(word);
      const rest = words.filter((word) => !isTag(word)).join(" ");
      if (rest) lines.push(line.match(/^\s*/)[0] + rest);
    }
  }
  const first = lines.length ? lines[0].trim() : "";
  if (tags.size) lines.push([...tags].join(" "));
  return { merged: lines.join("\n"), first };
}

export async function run(ctx, input) {
  const en = ctx.lang === "en";
  const card = input.card;
  if (!card || card.draft) return false;

  if (input.commandId === "first") {
    // The comments as they were read, in the new order: each is kept as it is, pictures and handwriting too.
    const at = input.comment.index;
    if (at === 0) return false;
    const list = card.comments;
    return ctx.apply.card(card.id, { comments: [list[at], ...list.slice(0, at), ...list.slice(at + 1)] });
  }

  const texts = (card.comments || []).filter((c) => c.kind === "text").map((c) => c.text);
  const { merged, first } = tidy(texts);
  const comments = merged ? [merged] : [];

  const change = {};
  if (comments.length !== texts.length || comments.some((t, i) => t !== texts[i])) change.comments = comments;

  // "The first comment" is the first text comment: pictures and handwriting have no line to read.
  if (!(card.title || "").trim() && first) change.title = first;

  if (!Object.keys(change).length) {
    ctx.ui.status(en ? "Nothing to tidy on this card" : "这张卡的评论不用整理");
    return false;
  }

  // One call, so one ⌘Z; no AI was asked, so it lands at once as the person's.
  if (!(await ctx.apply.card(card.id, change))) {
    ctx.ui.status(en ? "The card was not changed" : "这张卡没有改动");
    return false;
  }
  ctx.ui.status(en ? "Comments tidied (⌘Z undoes it)" : "评论已整理（⌘Z 撤销）");
}
