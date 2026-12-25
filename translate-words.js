// SPDX-License-Identifier: MIT
// Copyright (c) 2026 MarginNote
/**
 * 划词翻译 · Translate selected words. Two buttons on the bar of words she selected on a page. 看译文 shows the translation in
 * the small window beside them, where one click keeps the words as an excerpt with the translation on its back;
 * 摘录+译文 does both at once. The prompt is in this file: change it to change how it translates.
 */
export const manifest = {
  id: "pg.translate-words",
  name: "划词翻译",
  version: "0.1",
  permissions: ["read:source", "ai:fast"],
  // Marking her words as her hand does is Studio's to do (the contract, section 4).
  calls: ["studio.mark"],
  contributes: {
    commands: [
      // The small window next to her words, never over them (section 6): `view` below draws in it.
      { id: "look", title: "看译文", scope: "selection", window: "beside", hint: "译文显示在选中的字旁边" },
      { id: "keep", title: "摘录+译文", scope: "selection", hint: "摘成卡片，译文放在背面" }
    ],
    // Set once, under the extension in 扩展管理; every run gets it as input.settings.into.
    settings: [{
      // The first choice is what it begins with.
      id: "into", label: "译成", kind: "choice",
      choices: [{ value: "auto", label: "中文译成英文，别的译成中文" }, { value: "zh", label: "中文" }, { value: "en", label: "English" }]
    }],
    aiTasks: [{
      id: "render",
      prompt: "Translate `words` into the language named in `into`. The words were selected on a page of a book or paper the person is studying. A single word or term: its sense in this field first, then one short line of explanation. A sentence or more: a faithful, plain translation with the terms kept consistent, and no notes. Formulas, symbols, names of people and citations stay as they are. Answer with the translation only.",
      fields: { translation: "string" },
      inputs: { words: "string", into: "string" }
    }]
  }
};

// Her words translated; "" when there is nothing to translate. A failure of the AI throws: the caller says it.
async function translated(ctx, input) {
  const words = ((input.selection || {}).text || "").trim();
  if (!words) return "";
  const set = (input.settings || {}).into;
  const chinese = /[\u4e00-\u9fff]/.test(words);
  const into = set === "en" || (set !== "zh" && chinese) ? "English" : "Simplified Chinese";
  const got = await ctx.ai.run("render", { words: words.slice(0, 2000), into });
  return String(got.translation || "").trim();
}

// The words she selected become a card, the translation folded on its back: one ⌘Z.
async function keep(ctx, translation) {
  const made = (await ctx.ui.run("studio.mark", [], { as: "excerpt", back: translation })).result;
  return !!(made && made.done);
}

export async function run(ctx, input) {
  const en = ctx.lang === "en";
  let translation = "";
  try {
    translation = await translated(ctx, input);
  } catch (error) {
    ctx.ui.status(error.message);
    return false;
  }
  if (!translation) {
    ctx.ui.status(en ? "No words to translate here" : "这里没有可翻译的文字");
    return false;
  }
  return keep(ctx, translation);
}

export async function view(ctx, input) {
  const en = ctx.lang === "en";
  const out = document.createElement("div");
  out.style.whiteSpace = "pre-wrap";
  out.textContent = en ? "Translating…" : "正在翻译…";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "primary";
  button.style.marginTop = "10px";
  button.textContent = en ? "Excerpt, translation on the back" : "摘录，译文放背面";
  button.hidden = true;
  document.body.append(out, button);

  let translation = "";
  try {
    translation = await translated(ctx, input);
  } catch (error) {
    out.textContent = error.message;
    return;
  }
  if (!translation) {
    out.textContent = en ? "No words to translate here" : "这里没有可翻译的文字";
    return;
  }
  out.textContent = translation;
  button.hidden = false;
  // A click of hers inside the window may still mark the words she selected.
  button.onclick = async () => {
    button.disabled = true;
    if (await keep(ctx, translation)) ctx.ui.close();
    else button.disabled = false;
  };
}
