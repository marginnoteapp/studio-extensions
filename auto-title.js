// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 自动标题 · Auto Title. A card with an excerpt and no title gets a short one from the AI: on a click of 「起标题」, and,
 * when the person lets it run by itself, for each excerpt she makes. A title she wrote is left as it is.
 */

/** What it says, in Chinese, with the English of it; `{0}` is filled in, `{0|card|cards}` goes by the number. */
const EN = {
  '这张卡已经有标题了': 'This card already has a title',
};
let lang = 'zh';
const tr = (zh, ...values) => (lang === 'en' ? EN[zh] : zh).replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => (one === undefined ? values[i] : Number(values[i]) === 1 ? one : many));

/** Longer than this it is no title: in Chinese or Japanese characters, and in letters (six words of English are some 50). */
const MAX_TITLE = 24;
const MAX_TITLE_LETTERS = 64;

export const manifest = {
  id: 'pg.auto-title',
  name: '自动标题',
  version: '0.1.0',
  permissions: ['read:map', 'apply:cards', 'ai:fast'],
  contributes: {
    commands: [{ id: 'title', title: '起标题', scope: 'card', when: 'card.single && !card.draft', hint: '照摘录给这张卡起一个短标题' }],
    triggers: [{ on: 'excerpt', command: 'title' }],
    aiTasks: [{
      id: 'title', scope: 'card', tier: 'person', output: 'fields', model: 'fast',
      // In the language of the interface: Studio adds a `ui_language` line to what the model reads.
      prompt: 'Give this card a title: the one idea of its excerpt, as a short noun phrase, written in ui_language whatever language the excerpt is in. Chinese: at most 12 characters; other languages: at most 6 words. A name or term the excerpt gives in another language may stay as it is. No ending punctuation, no quotes, nothing that is not in the excerpt.',
      fields: { title: 'string' }, required: ['title'],
    }],
  },
};

/** The AI's answer as a title: one line, no quotes or ending punctuation; '' when it is none. */
function asTitle(raw) {
  const line = (typeof raw === 'string' ? raw : '').split('\n')[0].replace(/^[\s"'“‘「《]+|[\s"'”’」》。．.，,；;：:！!？?、]+$/g, '');
  return line.length <= (/[\u3040-\u30ff\u4e00-\u9fff]/.test(line) ? MAX_TITLE : MAX_TITLE_LETTERS) ? line : '';
}

export async function run(ctx, { card, auto }) {
  lang = ctx.lang;
  if (!card || card.draft || card.excerpt?.kind !== 'text' || !card.excerpt.text.trim()) return false;
  if (card.title.trim()) {
    if (!auto) ctx.ui.status(tr('这张卡已经有标题了'));
    return false;
  }
  const title = asTitle((await ctx.ai.run('title', { cardId: card.id })).title);
  return title ? !!(await ctx.apply.card(card.id, { title })) : false;
}
