// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 查 DOI · Look up a DOI. Of the selected card: the DOI found in its title, excerpt or comments is asked of Crossref,
 * and the paper's title, authors, journal and year become one comment. It asks one site, named below, and sends it
 * the DOI and nothing else; no key, no AI.
 */
export const manifest = {
  id: "pg.doi-lookup",
  name: "查 DOI",
  version: "0.1",
  permissions: ["apply:cards", "net"],
  // The only site it may ask (the contract, THE NETWORK): she sees this name before she installs it.
  net: { hosts: ["api.crossref.org"] },
  contributes: {
    commands: [{
      id: "look",
      title: "查 DOI",
      scope: "card",
      when: "card.single && !card.draft",
      hint: "按卡上的 DOI 查出标题、作者、期刊和年份，写成一条评论"
    }]
  }
};

const DOI = /\b10\.\d{4,9}\/[^\s"'<>，。；、）)\]]+/;

// The first DOI on the card: in its title, then its excerpt, then its text comments.
function doiOf(card) {
  const texts = [card.title, (card.excerpt || {}).text, ...(card.comments || []).map((c) => (c.kind === "text" ? c.text : ""))];
  for (const text of texts) {
    const found = DOI.exec(text || "");
    if (found) return found[0].replace(/[.,;:]+$/, "");
  }
  return "";
}

// What Crossref answers, as the lines of one comment.
function lines(work, doi) {
  const title = (work.title || [])[0] || "";
  const names = (work.author || []).map((a) => [a.given, a.family].filter(Boolean).join(" ") || a.name).filter(Boolean);
  const who = names.length > 3 ? `${names.slice(0, 3).join(", ")} et al.` : names.join(", ");
  const journal = (work["container-title"] || [])[0] || "";
  const year = (((work.issued || {})["date-parts"] || [])[0] || [])[0] || "";
  return [title, [who, journal, year].filter(Boolean).join(" · "), `https://doi.org/${doi}`].filter(Boolean).join("\n");
}

export async function run(ctx, input) {
  const en = ctx.lang === "en";
  const card = input.card;
  if (!card || card.draft) return false;

  const doi = doiOf(card);
  if (!doi) {
    ctx.ui.status(en ? "No DOI on this card" : "这张卡上没有 DOI");
    return false;
  }
  const link = `https://doi.org/${doi}`;
  if ((card.comments || []).some((c) => c.kind === "text" && c.text.includes(link))) {
    ctx.ui.status(en ? "This DOI is already looked up on the card" : "这张卡已经查过这个 DOI");
    return false;
  }

  // The answer comes whatever its status; only a site that is not named, or no network, throws.
  let answer;
  try {
    answer = await ctx.net.fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { as: "json" });
  } catch (error) {
    ctx.ui.status(error.message);
    return false;
  }
  const work = answer.ok && answer.json ? answer.json.message : null;
  if (!work) {
    ctx.ui.status(answer.status === 404
      ? (en ? `Crossref has no record of ${doi}` : `Crossref 里没有 ${doi}`)
      : (en ? `Crossref answered ${answer.status}` : `Crossref 返回了 ${answer.status}`));
    return false;
  }

  // One call, so one ⌘Z; no AI was asked, so it lands at once as hers.
  return ctx.apply.card(card.id, { comment: lines(work, doi) });
}
