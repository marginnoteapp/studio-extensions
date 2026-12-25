// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 下一页没摘的 · Next page without an excerpt. A button on the bar of the open document: it takes her to the next page
 * she has made no excerpt on, and starts again from page 1 after the last. Nothing is selected, no card changes, no AI.
 */
export const manifest = {
  id: "pg.next-unmarked",
  name: "下一页没摘的",
  version: "0.1",
  permissions: ["read:map"],
  // Taking her somewhere is Studio's to do (the contract, section 4): named here, run with ctx.ui.run.
  calls: ["studio.go"],
  contributes: {
    commands: [{
      id: "next",
      title: "下一页没摘的",
      // On the document's own bar: it needs no card selected.
      scope: "document",
      hint: "跳到后面第一页还没有摘录的"
    }]
  }
};

export async function run(ctx) {
  const en = ctx.lang === "en";
  const { activeDoc } = await ctx.read.cursor();
  if (!activeDoc) {
    ctx.ui.status(en ? "Open a document first" : "先打开一份文档");
    return false;
  }
  const { cards, documents } = await ctx.read.state();
  const count = documents[activeDoc.bookmd5]?.pageCount ?? 0;

  // Every page an excerpt of this document covers.
  const marked = new Set();
  for (const card of Object.values(cards)) {
    const at = card.excerpt;
    if (!at || at.bookmd5 !== activeDoc.bookmd5 || !at.startPage) continue;
    for (let page = at.startPage; page <= (at.endPage || at.startPage); page++) marked.add(page);
  }

  // From the page after hers, round to hers again.
  for (let step = 1; step < count; step++) {
    const page = ((activeDoc.page - 1 + step) % count) + 1;
    if (marked.has(page)) continue;
    await ctx.ui.run("studio.go", [], { page, bookmd5: activeDoc.bookmd5 });
    return true;
  }
  ctx.ui.status(en ? "Every other page has an excerpt" : "别的页都摘过了");
  return false;
}
