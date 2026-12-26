# MarginNote Studio: the extension contract

Written by `npm run export:extensions` from Studio's source; not edited by hand.
Copyright (c) 2026 MarginNote, under the MIT licence (LICENSE).

```text
The Studio extension contract: one page a model (or a person) reads once and writes an extension from.

THE SHAPE. An extension is four things, and they travel together: its script (run when she clicks, gone when it
ends), what it declares (the manifest: commands, settings, AI tasks, permissions), the files it brings (read only),
and what it keeps (bookkeeping, with limits). Studio keeps four things to itself, which an extension asks for and
never does: how a change lands on her cards (section 3), what goes on while she reads (section 4), what is drawn on
the main screen (where a button is, her settings, a window's frame: sections 1 and 6), and the ways out (the AI, a
file: sections 5 and 7). A need that fits neither list is a question for the contract, not a method to add.

THE MEASURE. What her hand can do in Studio, her extension can do; what her eyes can see, it can read.
So the list of what an extension may change is not this page's to invent: it is what she can change by hand, under
the names it is read by, and a thing her hand does that is missing here is a gap, not a decision. How it lands stays
Studio's (section 3). Kept to her hand alone: what leaves the study set or cannot be undone (deleting a study set,
sharing in public, her account, installing extensions). Of a page
there are its lines, what she selected on it, and what can be put into it (section 1); not there yet: text boxes,
handwriting, the table of contents.
It is the study set she has open that an extension reads and changes, as her eyes and hand do: another study set is
not there for it; what it needs of one, she puts into this one.

1. THE FILE. One plain JS file, no imports:

     export const manifest = {
       id: "pg.my-thing", name: "…", version: "0.1", api: 2,
       permissions: ["read:map", "apply:cards"],
       calls: ["studio.go"],            // only what it has Studio run (section 4): here, beside `contributes`, never inside it
       badge: { cardMeta: "seen" },     // only to show a mark of its own on cards (section 3): here too, never inside `contributes`
       contributes: {
         commands: [{ id: "go", title: "…", scope: "card",       // 'card': on the cards she selected, one or several (`input.selected`).
                                                              // 'selection' is not that: it is words she selected on a page (below).
                                                              // 'comment': on one comment she picked on an open card (below).
                                                              // 'map', 'document', 'set': on all of it, with nothing selected
           options: [                     // only if she is to fill something in: handed to the command as `input.args.<id>`
             { id: "tone", label: "…", kind: "choice", choices: [{ value: "short", label: "短" }, { value: "long", label: "长" }] },
             { id: "note", label: "…", kind: "text" }, { id: "count", label: "…", kind: "number", min: 1, max: 9 }, { id: "mark", label: "…", kind: "color" },
             { id: "book", label: "…", kind: "pages" }] }],                          // a document and its pages (THE DOCUMENTS)
         settings: [ … ],                 // the same shapes, set once for the extension: `input.settings.<id>` (section 6)
         triggers: [{ on: "excerpt", command: "go" }],           // only if she asked for it to run by itself (below)
         aiTasks: [ … ] } };              // section 5
     export async function run(ctx, input) { … }        // every ctx method is async here: await it
     export async function view(ctx, input) { … }       // only for a command with `window` (it draws in `document`)

   These are a manifest's names, each in its place; only `id`, `name`, `version`, `permissions` and one command
   are needed. A choice is 2 to 12 of `{ value, label }` (`many: true`: several
   may be ticked). A name that is not one of them (a `default`, a `shortcut`, an `event`), or one in the wrong place,
   is said by name when the file is installed, and the file is not kept.

   THE NUMBER OF THIS PAGE is `api: 2`; a file carries the one it was written by (left out: 1). The number goes up when
   the page gains names. No name is taken off it or given another meaning, so a file goes on working in every later
   Studio; one older than the file says that Studio is to be updated, and does not run it. Not promised: how a change
   lands (section 3: she may be asked about more), where a button is, how a window's frame looks, and the abilities
   of Studio's that follow a feature of its own (section 4).
   Number 2 added `newCard` (section 3: what a new card has, made with it); a file that uses it carries `api: 2`.

   EVERY `ctx` METHOD ANSWERS WITH A PROMISE in an installed extension, the reads too (`await ctx.read.card(id)`,
   `await ctx.read.state()`), also where the types below show a plain value. Not awaited, it is not the card.
   (`ctx.ui.status` alone may go without `await`: nothing comes back from it.)

   NAMES. The manifest id is `pg.` and letters, digits, `-` or `_`. The id of a command, a setting, an option, a
   button, an AI task: letters, digits and `_` only (`make_quiz`, never `make-quiz`). A file that breaks this is
   not installed.

   PERMISSIONS: list the ones used, from these and no others.
     read:map       the cards (read.state, card, subtree, selected, parts, cursor, searchCards)
     read:source    the documents' pages and what she selected on one (pageLines, pageText, searchDocs, studio.words)
     apply:cards    apply.card, and the blanks on an excerpt
     ai:fast, ai:strong   ai.run of a declared task, by its `model`
     storage        storage.get / set (the extension's own, for her account on this device)
     card-meta      cardMeta.set (its own mark on a card)
     review-deck    review.*
     export         ui.saveFile, ui.copyText
     folder         ui.folder*
     net            net.fetch, to the sites named beside `contributes`: net: { hosts: ['api.example.org'] }
     propose:documents   ai.page (the AI writes a page), propose.addDocument (one more document in the study set)
     propose:cards, propose:changes, propose:grouping   drafts she keeps or not, for work over a whole document

   A click of a command runs the file afresh, with `input = { commandId, selected, card, args?, settings?, selection?, comment?, auto?, moment?, button? }`: which
   command, the ids of the selected cards (in map order; of a card and cards under it selected together only the
   upper one is given: those under it are `read.state().children[id]`), the card when exactly one is selected (the
   CARD ITSELF, not its id: `input.card.id`, `input.card.title`, `input.card.excerpt`; null with several), which of
   the person's buttons was pressed (contributes.buttons), and whether it runs by itself (contributes.triggers).
   `view` gets the same input. `ctx.lang` is 'zh' or 'en'. No `fetch`, no timers with strings, no access to the
   page: the network is `ctx.net.fetch`, to the sites the manifest names (THE NETWORK). A command that is one prompt needs no script (`PluginCommand.prompt`). A command's `scope` says what it
   works on, and so where its button is (PluginScope): Studio places it, the extension does not. `when` on a command
   narrows it (left out: whenever its scope has something to work on): `&&`, `||`, `!` and comparisons over
   card.single, card.draft, card.childCount, card.hasExcerpt, card.isPicture, card.hasCloze, card.inReview,
   multi.count, multi.sameParent, multi.hasDraft, doc.open. `run` returning `false` says it did not do what it is
   for; anything else it returns matters only to an extension that had it run. A command may carry `hint`, one
   line shown under its title.

   WHAT SHE SELECTED ON A PAGE. A command of scope 'selection' is on the bar of words she selected (or a box she
   drew) and has not excerpted, beside 摘录 and 仅高亮. It runs with `input.selection = { kind: 'text' | 'box', text,
   bookmd5, page, endPage }` and no card. To mark it as her hand does: `await ctx.ui.run('studio.mark', [], { as })`
   (named in the manifest: `calls: ['studio.mark']`; read:source is enough, also for the card it makes) with `as` 'excerpt' (a card of it),
   'highlight' (the mark alone, not on the map), 'blank' (a blank band under it) or 'fold' (those lines folded away);
   `color` 0–15 for the first two, `back` words for the back of the card made. The answer is `{ done, result:
   { done, cardId? } }`: test `result.done` (false: nothing was marked, her selection is gone or cannot be marked
   that way; it does not throw), and `result.cardId` is the card an excerpt made, to go on with by apply.card. It marks only what she selected for
   this click, and with what the click does next it is one ⌘Z. A command that only reads her words (a dictionary,
   a translation) marks nothing; what it found is shown beside her words with `window: 'beside'` (section 6), and
   while that window is open a click of hers inside it may still mark them.

   THE DOCUMENTS. A page is read as she sees it: `(await ctx.read.pageLines(page, bookmd5)).lines` are its lines in
   reading order, each `{ text, x, y, width, height }` (`y`: its top, from the page's top). Work over a document asks
   her which one and which pages, with an option of kind 'pages': `input.args.book = { bookmd5, from, to }`, 1-based.
   Studio begins it with the document that fits the label (an answer book for one that says 答案) and, before the run,
   has scanned pages among them recognised if she agrees. One such command is no step of a button of hers and is not
   `callable`: a document is in one study set. Two documents are two such options.
   PUT INTO A PAGE, under a card's excerpt, the document itself as it was: `await ctx.propose.changes([{ id: cardId,
   blank: { height, after }, embed: { bookmd5, from, to } }])` (permission propose:changes) — a band to write in, and a part of another
   document folded there as its page shows it, formulas and figures too. A place on a page is `{ page, line }`, the line as
   pageLines gave it (or `{ page, quote }`, words found once on that page); `before: true`: up to the line before it.
   So an answer runs `from: { page, line: itsFirst }` `to: { page, line: theNextOnesFirst, before: true }`, over 3 pages at
   most. What is in the pages already: `(await ctx.read.state()).inserts`, `[{ kind: 'blank' | 'embed' | 'fold', host: cardId, page }]`.

   A COMMENT SHE PICKED. A command of scope 'comment' is on the small bar that comes up on an open card when she
   selects words in a comment of hers, or clicks a picture, handwriting or a merged card on it, beside 折起来 and 删除.
   It runs with that card as `input.card` and `input.comment = { index, words }`: the comment is
   `input.card.comments[input.comment.index]`, `words` those she selected in it ('' for one picked whole). To change
   it, hand the card's comments back with that one moved, folded, rewritten or left out (section 3, HER COMMENTS).
   `when` may name `comment.kind == 'image'` and `comment.folded`.

   NOTHING RUNS BETWEEN CLICKS. What must be remembered goes in `ctx.storage` or `ctx.cardMeta`. What must go on
   while she reads (a card coming due, a run on each new excerpt) is Studio's to do and
   an extension's to ask for (section 4, `contributes.triggers`): Studio has the ability, or it is not there yet.
   BY ITSELF: `triggers: [{ on, command }]` has one of the extension's own commands (scope 'card', no window) run on
   a moment of her study, on that moment's card (`input.card`, `input.auto === true`): `on` is 'excerpt' (she made an
   excerpt), 'range' (she changed what one covers, or its words), 'ocr' (the words of a picture she excerpted have
   been read) or 'rated' (she rated the card in review: `input.moment.rating`, 1 forgot … 4 easy). Off until she lets
   the extension run by itself in 扩展管理. Such a run adds to the card and fills what is empty; it never changes
   what she wrote, moves, merges or deletes, asks her nothing, opens no window, and moves her screen nowhere.

   FILES THAT COME WITH IT. An extension that needs a dictionary or a word list is a zip: the one .js at its top,
   and text files beside it (.json .txt .csv .tsv .md; 4 MB each, 32 MB and 200 files in all; plugin-package.ts).
   She installs the zip as she installs the file. `await ctx.storage.file('dict/a.json')` reads one: a .json
   parsed, any other as text. Its own only, read only, no permission; they are data and never run. They stay on
   the device they were installed on: where the extension arrived with her account and its files did not, the call
   throws with words for her that say to install it from its file again.

2. WHAT A CARD IS (read.card, read.state().cards[id]; read.state().children[parentId] = [child ids], root '__root__'):

     { id, title, excerpt?, text?, comments, color, fill, collapsed, layout?, width?, links?, draft?, origin?, createdAt, updatedAt }
     excerpt:   { kind: 'text', text, bookmd5, startPage, endPage } or { kind: 'image', media, ocrText?, bookmd5, startPage, endPage }
                (what was marked in a document; `ocrText`: the words read from a picture). Where on its pages:
                `rects: [{ page, rect: { x, y, width, height } }]`, in PDF points, `y` the box's foot from the page's foot
     text:      words typed on the card itself
     comments:  in the order they stand on the card, each with `collapsed: true` when it is folded away (the card's back):
                { kind: 'text', text } | { kind: 'image', … } | { kind: 'ink', … } handwriting | { kind: 'audio', … } a
                recording | { kind: 'merged', card } a card merged into this one | { kind: 'native', label } an MN comment kept as it is
                A tag is a `#word` inside a text comment, as MN keeps it.
     color:     0 淡黄 1 淡绿 2 淡蓝 3 淡粉 4 黄 5 绿 6 青 7 红 8 橙 9 深绿 10 深蓝 11 深红 12 白 13 浅灰 14 中灰 15 紫
     fill:      how its excerpt is drawn: 1 填充 (filled) 2 描边 (outlined)
     collapsed: its branch is folded
     layout:    how its branch is laid out (分支样式); absent is 0:
                0 向右 1 右下 4 右上 2 向下 3 向左 7 左右分布 60 鱼骨（上下交替） 61 鱼骨（全在下） 64 鱼骨（全在上） 100 框架
     width:     its width in MN's units; absent: as wide as cards are. Her hand's three: 450 窄 1000 宽 1400 很宽
     links:     ids of the cards it is linked to (the other card lists it too)
     draft:     set on a card the AI proposed and the person has not kept yet: leave those alone

3. CHANGING CARDS: say what you want, Studio decides how it lands.

     await ctx.apply.card(cardId, { title?, color?, fill?, collapsed?, layout?, width?, link?, unlink?,
                                     comment?, back?, comments?, excerpt?, part?, child?, sibling?, summary?, with?,
                                     newCard?, source?, moveUnder?, mergeInto?, delete? })

   EVERY WORD IS A STRING: `title`, `comment`, `back`, `excerpt`, `child`, `sibling`, `summary` are plain strings. A value of the wrong kind or out of range, and a name this page does not give, throw, naming it:
   nothing is passed over. The answer is `true` when it landed (the new
   card's id when it made one), `false` when nothing changed (it was so already, or she said no).
   A NEW CARD, one a call, as her hand makes them (other names in the same call are written on `cardId`, HER card, not on
   the new one: what the new card has goes in `newCard`, below):
     child: 'title'     under `cardId` (several lines are an outline: indented lines go under)
     sibling: 'title'   after `cardId`, at its level
     summary: 'title', with: [otherIds]
                        MN's summary card (概要) over `cardId` and those cards: at their level, bracketing them.
                        Where MN makes none (they are not under one parent, or are at the top of the map) the card
                        is added after `cardId` and linked to each of the others instead.
     newCard: { comments?: ['words', { kind: 'image', dataUrl }], back?: 'its folded back', color?: 0–15 }
                        WHAT THE NEW CARD HAS besides its title, made with it in one step: `comments` in order, written
                        as HER COMMENTS below are (words, a new picture, one handed over from another card). All of it
                        is checked before the card is made: a picture too large or words too long, and the call throws
                        with NO card made, never an empty one. With a one-line `child`, `sibling`, `summary` or `source`.
     source: { page, quote, bookmd5? }
                        an EXCERPT of a document under `cardId`, as she makes one: tied to those words on that page, so a
                        click on the card takes her there. By itself, or with a one-line `child` / `sibling` as its title.
                        `quote`: the page's own words (line breaks and punctuation do not matter), `page` 1-based,
                        `bookmd5` when it is not the open document. `rect` ({ x, y, width, height } as pageLines) instead
                        of `quote`: that box as a picture; with it: which of several places the words are. Words not on
                        the page, or there more than once without a `rect`, throw: no card is made.
   The answer is then the new card's id (of an outline, its first card): to give it a back, a comment or a colour,
   `await ctx.apply.card(thatId, { … })` next (a `back` in the call that makes it would be `cardId`'s own back, so
   that call is refused by name). A new card is under or beside one she has, nowhere else.

   The extension does not choose between doing and proposing (card-change.ts):
     - It did not ask the AI since its command was clicked: the words are the person's, and everything lands at once.
     - It asked the AI (ai.run, ai.page, a prompt): what it adds lands at once, marked as the AI's; changing words the
       person wrote, merging or deleting is asked about first, by Studio, once.
     - A site answered it (net.fetch): the words may be anyone's. What it adds lands at once; changing words the person
       wrote, merging or deleting is asked about first, as after the AI. If the site is an AI's, add `byAi: true`.
     - Words of the AI's kept from an earlier click (an answer shown in a window, used later): add `byAi: true`.
   HOW A CARD LOOKS is set under the name it is read by: `color`, `fill`, `collapsed`, `layout`, `width` (200–2400;
   0 puts it back as wide as cards are). `link: otherId` links the two cards, both ways; `unlink: otherId` takes the
   link away. None of these are words: they land at once, whoever's the click is and in a run by itself. A link
   taken away is the exception: it was hers, so after the AI she is asked first, and in a run by itself it stays.
   THE WORDS OF AN EXCERPT (`excerpt: '…'`) are the card's to tidy, as in MN: line breaks, spaces, punctuation. The
   mark on the page stays where it is; blanks follow their words. They are the document's words, not the AI's to
   rewrite: after asking the AI the person is asked first, and in a run that began by itself they are left as they
   are. Without the AI they land at once, also in a run by itself. Of a picture excerpt: the words read from it.
   HER COMMENTS, `comments: [ … ]`, are written in one of two ways:
     A list of strings is her TEXT comments as they should be. Pictures, handwriting and the rest stay where they are.
     The comments AS READ, handed back, are ALL of them, whatever they are, in the order given:
       const list = [...input.card.comments];
       comments: [list[2], list[0], list[1]]                                    // another order: a picture first
       comments: list.map((c, i) => (i === at ? { ...c, collapsed: true } : c))  // one folded away (false: opened)
       comments: list.map((c, i) => (i === at ? { ...c, text: '…' } : c))        // a text comment rewritten
       comments: list.filter((c, i) => i !== at)                                 // one deleted
       comments: [...list, 'a new one']                                          // a string among them is a new text comment
       comments: [...list, { kind: 'image', dataUrl }]                           // a new picture: a PNG or JPEG data URL, up to 2 MB
     One left out is gone, a picture too (an empty list: every text comment; on a card without any, what else it has). A picture, handwriting or a recording may be handed to another card of the
     study set the same way: first `apply.card(otherId, { comments: [...otherCard.comments, c] })`, then this card's
     list without it. A merged card or an MN comment stays on its own card, and besides a new picture none can be made up: one that was not read is refused by name.
     A comment made into a card of its own is `child` with its words (or `newCard: { comments: [c] }` for its picture), then this list without it.
   A PART OF A CARD is named by a small heading in its text comments, as MN users write them: a line that begins
   with 【答案】 opens the part 答案, which runs to the next such line or the end of that comment. A card has no
   fields beyond this. `ctx.read.parts(cardId)` → [{ label, text }]; `part: { label, text }` in apply.card rewrites
   that part alone (a new comment when it is not there; '' takes it away). What the person studies is kept this
   way, on the card, where she sees it, edits it and takes it to MN; cardMeta and storage are bookkeeping, with a
   limit: 4,000 characters of JSON for one extension on one card; 256,000 for one storage value, 512,000 for all.
   WHERE BOOKKEEPING GOES. `ctx.storage` is her account's on this device: the same in every study set, and it knows
   nothing of which one is open; her other devices each keep their own. What belongs to one study set is a mark on
   a card of it, and goes where the card goes: `await ctx.cardMeta.set(cardId, key, value)` (undefined takes it
   off; not a step of ⌘Z), read with `ctx.cardMeta.get(cardId, key)` and on every card
   as it is read, under the manifest's id: `card.addon?.['pg.my-thing']?.[key]`, so one `read.state()` finds the
   marked cards. To have a mark seen, the manifest says so beside `contributes`:
   `badge: { cardMeta: key, text?: '…', tone?: 'neutral' | 'warn' | 'danger' }`, and Studio draws that small
   label on each card where the key is set (the value itself when it is a short string and no `text` is given).
   NOTHING OF HERS IS CUT. A title holds 2,000 characters, a comment or an excerpt 20,000, a card 60 text comments.
   A change past that is refused whole and `apply.card` throws with words that say so; it is never shortened. Words
   already on the card do not count: send her comments back as you read them, however long or many they are. A
   comment sent back word for word is the comment it was; one rewritten in its place is still that comment (it stays
   Markdown, stays folded). An outline for `child` is the exception: it stops at 200 cards. A longer one goes in
   several calls in the same click, each answering the id of its first new card to hang the next part under.
   `apply.card` answers false when nothing was changed (it is that way already, the person said no, the card is gone
   or a draft).
   Everything one click does, by whichever method, is one ⌘Z. Studio redraws; there is nothing to refresh.
   Cards she selected are the command's to change, however many. Of cards the person did not select: adding to a few goes by; deleting, merging or rewriting one, or changing more
   than five, Studio asks her about once. A command of scope 'map', 'document' or 'set' was clicked for all of it:
   of that one only the deleting, merging and rewriting is asked about, not how many.
   `propose.*` is for work the person should pick from: draft cards on the map, kept or not in the draft bar (a batch
   over a book, an AI's suggestions). Its words are always the AI's. A command on her cards or her selected words hangs
   them under a card; only one over a map, a document or the study set may begin a branch at the top ('__root__'). It is
   no other way to change a card: what `propose.changes` does to one lands by the rule above, by itself as on a click.

4. STUDIO'S OWN ABILITIES are commands, not methods: 按页拆卡, the covers of 回忆, checking against the source and the
   like are run with `ctx.ui.run('studio.<name>', cardIds, args)`, named in the manifest's `calls` (studio-commands.ts).
   TWO KINDS. `studio.go`, `studio.mark`, `studio.words` and `studio.ask` do what her own hand does, and are kept as
   every method is. The others are each a part of one feature of Studio's (回忆, 按页拆卡, 导入引用), marked
   [follows …] in the list below: when that feature changes they change with it or go. A call to one that is gone
   answers `done: false`, and the check of the file names it. Build on them what belongs to that feature only.
   GOING SOMEWHERE is one of them: `await ctx.ui.run('studio.go', [cardId], where)` takes her screen where her own
   hand could, and changes nothing of hers. With a card: it is selected and brought into view on the map;
   `{ source: true }` shows its excerpt on its page (回原文); `{ focus: true }` shows only its branch (a child map's
   door is entered), `{ focus: false }` the whole map again. Without one: `{ page, bookmd5?, quote? }` opens that
   page (1-based; the document being read when none is named) and lights the quote; `{ view: 'doc' | 'both' | 'map' }`
   is 只看原文 / 原文和脑图 / 只看脑图; `{ mapStyle: 'modern' | 'classic' }`; `{ fit: true }` the whole map in the
   window. Several may be named together. It answers `{ went }`. One party moves her screen at a time: in a run that
   began by itself it does nothing. Every one of these abilities has its line in STUDIO_DOCS (command-prompt.ts).

   An extension's own window command is opened the same way, from a command without one: `ctx.ui.run('<its id>.<command>')`,
   last (nothing follows a window), with no listing in `calls`. `byAi` marks a `child` made with it as well.

5. AI TASKS. `await ctx.ai.run(taskId, { cardId, ...inputs })` for a task in `contributes.aiTasks`. With scope 'card'
   Studio sends the card's title, its excerpt's words (a picture excerpt: declare an 'image' input and send it) and
   its text comments, then each declared input as a line `name: "value"`; every declared input may be left
   out. With `output: 'fields'` the answer is the object of the declared fields itself: `{ title: '…' }`.
   A failure throws; Studio has not told the person: say it with `ui.status`.

   A TASK OF THE EXTENSION'S OWN, whole (permission ai:fast, or ai:strong with `model: 'strong'`):
     { id: 'make_quiz', prompt: 'what the AI is to do, in words',
       fields: { question: 'string', answer: 'string' },      // what comes back: 'string' | 'string[]' | 'number'
       inputs: { note: 'string' } }                           // only if something besides the card is sent
   About one card: `const got = await ctx.ai.run('make_quiz', { cardId })`, and `got.question`, `got.answer` are
   the answer. About several of her cards at once: declare `scope: 'siblings'` and call with `{ cardIds: [...] }`
   (each card goes as its title and the start of its words). Every other key passed must be declared in `inputs`,
   or the call throws. Nothing else need be declared: left out, `scope` is 'card', and `tier: 'person'`,
   `output: 'fields'`, `trigger: 'user'` are what is meant.

   STUDIO'S OWN QUESTIONS are asked by name, with no prompt of the extension's (theirs stay on the server). One is
   `translate`: declare `{ id: 'translate', scope: 'page_text', tier: 'person', output: 'answer', model: 'fast' }` and
   `await ctx.ai.run('translate', { text, target?: 'zh-Hans' | 'zh-Hant' | 'en', bookmd5?, page? }, { onText })`. It
   answers `{ text, target, cached }`: a word gets its sense here and a line of explanation, a sentence a translation
   (`bookmd5` and `page` give Studio the sentences around it). `onText(soFar)` is called as the words come. The same
   words asked again are answered from what Studio kept, with no call. Several cards are one question, not one each:
   `{ texts: ['…', '…'], target?, bookmd5? }`, up to 60, answers `{ texts, target }` in the same order: one already in that
   language comes back as it is, one that did not come as ''. Left out, `target` is the language she last chose.

   WHOSE A QUESTION IS. The AI is asked in a command she clicked, within a moment of a click inside the extension's
   window, or in a run by itself that she let the extension make (a trigger); never when the file loads, from a
   timer, or between those. A click lasts while Studio is still doing what it led to (studio.words reading a box, an
   answer coming) and a moment after, so what is asked next with the result is still hers. Two questions a click or
   a run, at most; what runs by itself has a number a day of its own, and past it stops without a word.

   SEEN BEFORE IT IS KEPT. Before she installs an extension she may try its first card command on the card she has
   selected: Studio runs it on a copy of the study set and shows her that card (and any other it touched, added or
   deleted) as it is and as it would be. Nothing is asked of the extension for this: what it does through
   `ctx.apply.card` is what is shown. On the copy nothing is saved, exported or rated, and no window opens; what it
   would put into her review is listed with the card. The command tried is its first on cards that opens no
   window, with its options as they stand before she fills them in.

   WRITTEN FROM A SENTENCE OF HERS. Where she is, on her selected cards, on what she selected on a page or on a comment
   she picked, she may say what she wants done and Studio's AI writes the extension. One for a selection, or with a
   window, is run on the very thing she said it of, and kept only when she says it helped. That writer is given this page and a line for each method, and nothing else; its file is
   read and tried as any other's, she is shown the trial, and what she says is wrong goes back to it. So this page
   is the whole of what a writer knows: what one gets wrong is mended here. One she has installed is changed the
   same way (让 AI 改): the writer is given its file and her words; what comes back keeps its manifest id and takes
   its place when she says so, with its settings and the data files it came with as they were.

6. WINDOWS. `view(ctx, input)` draws in `document.body`; Studio's colours are CSS variables and plain `button`s are
   styled (button.primary, button.danger). `ctx.ui.close()` closes it. A window gets no events: it reads what it
   needs when it opens. What changes the study set there needs a click of the person's inside it.

   THE FOUR KINDS. 'card' over the selected card; 'panel' a small panel over the page; 'side' the column at the
   right; 'beside' next to what she selected on the page (a command of scope 'selection') or next to the card
   where she selected it (scope 'card'), never over it: this is the small window, and the one for
   working on a single card, as she keeps it in sight, so it does not repeat her words or the card ('side' is for a list she goes through with the map in sight). The frame of each is Studio's: where it is, its title, how it closes. Of
   'beside' also 📌: pinned it stays while she reads on, and the next opening uses it where it is; not pinned, a
   press outside closes it. One of each kind at a time, whoever opened it. Studio's own 翻译 is in this window.

   SETTINGS are not a window. What she sets once for the extension is declared in `contributes.settings`, in the same
   words as a command's `options` (text, choice, choice with `many`, number, color; up to 16). Studio draws them under
   the extension in 扩展管理 and keeps them; every run and window gets them whole as `input.settings`, each with the
   value it begins with until she changes it (a text: none).

   THE NETWORK. An extension that looks something up or brings something in names its sites in the manifest,
   beside `contributes`, and asks for the permission `net`:
     net: { hosts: ["api.example.org"], keys: [{ id: "key", label: "Access token", host: "api.example.org", header: "X-Token" }] }
   `hosts`: domain names only, https only; `*.example.org` is every name under it. She is told the sites when she
   installs it, and what an update asks for more. What she typed as a key goes with its `host`: another host, and she types it again. `const r = await ctx.net.fetch(url, { method?, headers?, body?, key?, as?: 'text' | 'json' | 'bytes' })`
   → `{ ok, status, url, type, text | json | bytes }`, whatever the status. A site that is not named throws. In
   the iPad and Mac apps any site named can be read; on the website only one that lets web pages read it (CORS). No
   cookies, no `fetch` of the script's own. `keys` are what she types once in 扩展管理 (an API key): `key: "key"`
   has Studio add it to that request as its header (a `prefix` in the key is put before it); the script never reads it, and while she has not typed it the
   call throws in words that tell her where (`await ctx.net.keys()` → `{ key: false }` to say so sooner). Only on a
   click of hers or in a window. A PDF brought in: `as: 'bytes'`, then `ctx.propose.addDocument({ name, bytes })`.

7. THE REST: `read` (the study set, its documents and pages), `ai` (tasks the manifest declares; never a model called
   directly), `ui` (a status line, a pick, the four kinds of window, another extension's command, a file out), `net` (the sites it names),
   `review` (MN's review deck), `storage` / `cardMeta` (what the extension keeps; `storage.file`, what it brought).
   What a method needs is named by a permission in the manifest; what an extension registers is taken back when it
   is switched off, and what it brought goes when it is uninstalled.

`@phase 1`: implemented now. `@phase 2`: declared so the contract is whole; calling it throws PluginPhaseError.

Red line: the context's top-level names are a closed list (plugins.test.ts checks it). Only objects
MN itself keeps in its file format (cards, excerpts and their blanks, documents, review decks) may have a host API of
their own. An extension's own idea (a mistake count, an answer link…) gets no namespace here and no key in the host's
`when` context: it lives in cardMeta / storage, and its conditions are `ui.contextKey`.


Every method an installed extension has (besides ctx.lang, and ctx.ui.close() in a window, nothing else exists on ctx):
  - ctx.read.state() → { cards: { [id]: Card }, children: { [parentId]: id[] }, documents: { [bookmd5]: { bookmd5, name, pageCount } } }; the top of the map is "__root__"
  - ctx.read.card(id) → Card | null
  - ctx.read.parts(cardId) → { label, text }[] — the parts of a card by the small headings in its text comments: a line beginning 【答案】 opens the part 答案, up to the next such line. To rewrite one: apply.card(cardId, { part: { label, text } })
  - ctx.read.subtree(rootId) → Card[] (the card and everything under it, map order)
  - ctx.read.selected() → id[] (the cards the person selected)
  - ctx.read.documents() → [{ bookmd5, name, pageCount }]
  - ctx.read.pageText(page, bookmd5?) → string | null
  - ctx.read.pageLines(page, bookmd5?) → { lines: [{ text, x, y, width, height }], width, height, unrecognised? } | null — the page as lines, in reading order (two columns: left, then right); y is a line's top measured down from the top of the page; the header, the footer and the page number are lines too; unrecognised: a scan with no text yet, no lines. A line as given here names a place for propose.changes
  - ctx.read.pageLayout(page, bookmd5?) → { items: [{ str, transform: [a, b, c, d, x, baselineY], width, height }], rotation, unrecognised? } | null — the pieces the PDF stores (often one character each; y grows UP from the bottom), only where their fonts and exact places matter: for the words of a page use read.pageLines
  - ctx.read.pageMetrics(page, bookmd5?) → { width, height, rotation } | null
  - ctx.read.searchDocs(query, bookmd5?) → [{ bookmd5, page, snippet }] (spaces and case ignored, at most 50)
  - ctx.read.searchCards(query) → [{ id, title, page? }]
  - ctx.read.retrieve(question, { sources?: ['docs','cards'], bookmd5s?, excludeCardIds?, limit? }) → { hits: [{ source: 'docs', bookmd5, page, quote, text, score } | { source: 'cards', cardId, title, text, score }], mode, unindexedPages, unrecognisedPages } (passages and cards that answer a question by meaning and words, best first; a hit's quote + page + bookmd5 go straight into propose.cards to make an excerpt; mode 'keyword' means words only for now)
  - ctx.read.cursor() → { activeDoc?: { bookmd5, page }, selectedCards: id[], selection?: { kind: "text" | "box", text, bookmd5, page, endPage } } (where the person is reading, the cards selected, and the words she has selected on a page and not excerpted; the last needs read:source)
  - ctx.propose.cards(cards, { attachTo, bookmd5?, inferred?, headings? }) → { placed: how many landed (a number, not a list), refused: [{ title, reason }] } — new draft cards under attachTo (a card id; "__root__", the top of the map, only for a command of scope 'map', 'document' or 'set'); each card { id: your own key, parentId: another key of this call or null, title, body?, quote?, page?, bookmd5? }; a quote found word for word on its page (of the card's bookmd5, else the call's) makes the card an excerpt — cards from several documents (a multiple slot) go in one call, each with its own bookmd5 — a quote of a few characters is too short to find safely in running text unless headings: true says the quotes are headings (then it anchors to a whole line of its page). Send them in one call.
  - ctx.propose.changes(offers) → { placed: a number, refused: [{ title, reason }] } — for what goes into a card's document beside it, and for a card folded into another; to change a card itself (its words, place, look, links) use apply.card, blanks apply.addCloze, the deck review.join: the same changes sent here land by the same rule, as the AI's. A PLACE is a line of a page: { page, line } (a line as read.pageLines gave it, best) or { page, quote } (a short clear piece of the line, word for word from the page text, no formula characters); before: true with either means the line before it. Each offer { id: an existing card id, and any of: attachMerged: { card: { title, comments: [{ kind: "text", text }] }, collapsed?: boolean (default true) } (挂折叠合并), blank: { height?: number, after?: PLACE } (a band to write in, put into the card's document right below the card — height in MN band units, 768 = one page width, default 400, 50–1600), embed: { bookmd5: that document's, from: PLACE, to: PLACE, after?: PLACE, closed?: true } (that part of another document of the study set — e.g. the question's answer in the 解析册, from its first line to its last, in reading order, as the page shows it: formulas stay pictures, no OCR needed — put folded below the card, after its band), fold: { from?: PLACE, to: PLACE, text?: "一句话", closed?: true } (fold a part of the card's OWN document away, MN's fold: from the card's first line (or the line `from`) to the line `to` — the NEXT question's first line with before: true folds the whole question; text is the one line shown on the seam while folded, at most 120 characters; never over another fold, a band or an embedded part, and a card is not folded and given a band or an answer) }. blank and embed go below the card's excerpt; when the excerpt is only the question's first line, pass after: the question's LAST line, or the band cuts the question in two; a quote is looked for from the card's first line down. A card already with a band, with a part of that document, or folded, is refused as already so — safe to run again. The excerpt is never changed. Send them in one call: one step she undoes with one ⌘Z.
  - ctx.net.fetch(url, { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', headers?, body?: string, key?: an id of net.keys, as?: 'text' | 'json' | 'bytes' }?) → { ok, status, url, type, text | json | bytes } — command plugins only (permission net): asks one of the sites the manifest names under net: { hosts: ['api.example.org'] }, by https, and no other; the answer comes whatever its status; `key` has Studio add what she typed for that site as its header (the extension never sees it); it throws when she has not typed it, the site is not named or cannot be reached. Not in a run that began by itself
  - ctx.net.keys() → { id: true | false } — command plugins only (net): which of the manifest’s net.keys she has typed
  - ctx.propose.addDocument({ name, markdown } | { name, bytes: a PDF's Uint8Array (ui.folderRead) }) → { bookmd5, added: false when this very document is here already } — command plugins only (permission propose:documents), on a click of hers: one more document of the study set, as when she drops a file into it (Markdown is set as pages, its headings the table of contents); it joins her documents, is not opened, makes no card, and is not a step of ⌘Z
  - ctx.propose.grouping({ attachTo?, groups: [{ parentTitle, childIds }] }) → { placed: a number, refused: [{ title, reason }] } — new parent cards for groups of one card's children — cards already in the study set only: cards this run proposes are drafts and cannot be grouped; to group new cards, propose the group cards first and the new cards under them (parentId) in propose.cards
  - ctx.ai.run(taskId, input, { onText? }) → the declared fields of a task of the extension's own (it has a prompt), or the answer of one of Studio's own (translate) — a task the manifest declares, in a command she clicked or one run by itself; input { cardId? or cardIds?, ...keys declared in its inputs }. Use deterministic rules for structure and matching; use an AI task for a judgement keywords cannot make (classifying, telling a method from a topic, summing up), several items per call. Off in a dry run unless the person turns it on: the host then asks them to — never take the AI step out to make a run pass.
  - ctx.storage.get(key) → value | undefined (the script's own)
  - ctx.storage.set(key, value)
  - ctx.storage.file(path) → a file the extension brought in its package (a zip: the script and its data files), read only: a .json parsed, any other as text
  - ctx.ui.status(text) — one line shown to the person
  - ctx.ui.pick(cardId, [{ id, label, hint? }]) → the chosen id | null — command plugins only: a small menu by the card; the run's clock stops while the person chooses
  - ctx.read.pagePicture(page, { rect?: { x, y, width, height }, bookmd5? }?) → { dataUrl, width, height } | null — the page as a picture as she sees it printed (JPEG, about 1400 px wide), or only the part in rect (the page's own units, as read.pageLines gives them: a line's box is a rect): for an AI task input declared 'image', or to put on a card as a new picture comment (apply.card)
  - ctx.read.cardPictures(cardId) → [{ kind: 'excerpt' | 'image' | 'ink', dataUrl, width, height }] — the card's pictures (its picture excerpt, picture comments, handwriting on white), each a data URL for an AI task input declared 'image' (vision)
  - ctx.cardMeta.get(cardId, key) → value | undefined — command plugins only: this plugin's own mark on a card
  - ctx.cardMeta.set(cardId, key, value) — command plugins only (permission card-meta): saved with the card outside the undo history; manifest contextKeys / badge read it
  - ctx.review.deck() → { id, title, cards: { [cardId]: { addedAt, progress? } } } | null — command plugins only (permission review-deck): the study set's review deck
  - ctx.review.entry(cardId) → { addedAt, progress? } | null — command plugins only (review-deck): null when the card is not in review
  - ctx.review.join(cardIds) → how many joined — command plugins only (review-deck): one undo step with the rest of the click
  - ctx.review.leave(cardIds) → how many left — command plugins only (review-deck)
  - ctx.review.report(cardId, rating) → { due } | null — how she did on a card just now: 1 forgot, 2 hard, 3 remembered, 4 easy; Studio works out when it comes next (null: not in the deck) — command plugins only, on a click (review-deck)
  - ctx.review.start(cardId | null) → how many cards it asks (0: none) — command plugins only (review-deck): begins the review of a card and what is under it, or of what is due today
  - ctx.ui.canRun("pluginId.commandId") → boolean — command plugins only: whether another extension's command (named in manifest.calls, and callable) is switched on
  - ctx.ui.run("pluginId.commandId", cardIds, args?) → { done: boolean, said?: string, result? } — command plugins only: Studio runs that command on these cards; done is false when it did not run or did not do what it is for, said is the last thing it told the person. Studio's own abilities are run the same way: the list below
  - ctx.ui.commands() → { id, title, hint?, from, window, on, options?, says? }[] — command plugins only, manifest.calls: "any": the other extensions' commands the person may pick from; `options` is what a command asks to be filled in (it declares them on itself: options: [{ id, label, kind: "text" | "choice" | "color", … }]), which Studio draws and hands to it as input.args
  - ctx.apply.card(cardId, { title?, color?: 0–15, fill?: 1 filled | 2 outlined, collapsed?: boolean, layout?: 0 right | 2 down | 7 both sides | 100 frame | 60 fishbone (ten in all, as card.layout), width?: 200–2400 or 0 for the usual, link?: another card id (linked both ways), unlink?: a card id, comment?, back?: one more comment folded away (the card’s back), comments?: string[] (her text comments) or the card’s comments as read, handed back reordered / folded / left out (all of them, pictures too) with a new picture among them as { kind: "image", dataUrl }, excerpt?: string, part?: { label, text }, child?: a new card under it, sibling?: a new card after it at its level, summary?: a summary card (概要) over it and the cards of with?: [ids], source?: { page, quote, bookmd5? } a new card that is an excerpt of those words of that page (rect instead of quote: that box as a picture), moveUnder?, mergeInto?, delete? }) → true | false | the new card’s id when it made one — command plugins only (permission apply:cards): say what the card should be; Studio decides how it lands. Without the AI since the click it lands at once as the person’s; after asking the AI, what is added lands marked as the AI’s, and changing words the person wrote, the words of an excerpt, a merge or a delete is asked about first. excerpt: the words of the card’s excerpt as they should read (tidied line breaks, spaces, punctuation)
  - ctx.read.media(key) → { bytes: Uint8Array, type } | null — command plugins only: a picture or recording on a card, byte for byte (its media key)
  - ctx.read.inkSvg(key, { width, height }) → SVG text | null — command plugins only: handwriting on a card
  - ctx.read.excerptPicture(cardId) → { bytes: Uint8Array, type } | null — command plugins only: a picture excerpt as the card asks with it
  - ctx.ui.saveFile(name, string | Uint8Array) — command plugins only (permission export): saves one file a click; several go in a zip
  - ctx.ui.copyText(text) → true | false — command plugins only (export): puts text on the clipboard
  - ctx.ai.page(cardId, { said, ask }) → { ended: "page" | "answered" | "stopped" | "failed" } — command plugins only (permissions propose:documents and ai:fast): the AI writes one page about the card, hung under it; said is the short line the person sees, ask the whole instruction
  - ctx.ui.folder() → { can, name } — command plugins only (permission folder): whether this browser can keep a folder in step, and the one remembered for this plugin and study set
  - ctx.ui.openFolder(anew?) → its name | null — command plugins only (folder): the remembered folder, or the one the person picks
  - ctx.ui.folderRead(path) → Uint8Array | null — command plugins only (folder)
  - ctx.ui.folderWrite(path, string | Uint8Array) — command plugins only (folder): refused when a line the person wrote would be lost
  - ctx.ui.folderRemove(path) — command plugins only (folder): files Studio made, never a note
  - ctx.ui.folderList(dir) → file names right in it — command plugins only (folder)
  - ctx.read.headings(bookmd5?) → string[] — command plugins only: the headings of the open document, in order
  - ctx.apply.addCloze(cardId, { terms: string[], occurrence?: "first" | "all" } | { boxes: [{ x, y, width, height }] }) → { added, missing, refused? } — command plugins only (permission apply:cards): blanks words of a text excerpt (the host finds them) or boxes (0–1) on a picture excerpt; blanks already there stay; refused is the reason to show
  - ctx.apply.removeCloze(cardId, masks from card.excerpt.masks | null for all) → how many were taken off — command plugins only (apply:cards): the person is asked first; 0 when they keep them

Every ability of Studio's own: await ctx.ui.run('studio.<name>', cardIds, args), its answer in `result`; each one used is named in the manifest's `calls` (["studio.go"]). One marked [follows …] is a part of that feature of Studio's and changes when the feature does (section 4):
  - studio.recallAsk (cards) → result: string[] — while 回忆 is on: these cards covered again and shown; the words each shows while covered (permission review-deck) [follows 回忆]
  - studio.recallReveal (cards) — while 回忆 is on: the covers off, the first card's excerpt shown on its page (review-deck) [follows 回忆]
  - studio.recallMissed (cards) — while 回忆 is on: marked 待复习 for this pass (review-deck) [follows 回忆]
  - studio.cover (no card, { heading, items: [{ title, children: string[] }], hint? }) — while the extension's own column (window: "side") is open: the book and the map covered, these titles shown on the book (review-deck) [follows 回忆]
  - studio.explained (one card or none, { text }) — while the cover is on: what the person said from memory kept as a comment on the card; none: about the whole map (review-deck; in a window, on a click of hers) [follows 回忆]
  - studio.check (one card or none, { text }) → result: { ended } — what she said checked against the source by the AI, answered in 问 AI (ai:fast; one AI question; not from a window over a card) [follows 回忆]
  - studio.splitPages (one card, { format, from, to }) — 按页拆卡 opened and filled in, the card as the sample, pages from–to; the person starts it (read:map; in a window, on a click of hers; not from a window over a card) [follows 按页拆卡]
  - studio.importCitations (no card) → result: a report | null — 「导入 Zotero .bib / .json 挂引用」; null when no file was picked (in a window, on a click of hers) [follows 导入引用]
  - studio.go (one card or none, { source?, focus?, page?, bookmd5?, quote?, view?, mapStyle?, fit? }) → result: { went } — her screen taken somewhere, as section 4 says (read:map; nothing in a run by itself)
  - studio.mark (no card, { as: "excerpt" | "highlight" | "blank" | "fold", color?, back? }) → result: { done, cardId? } — what she selected on the page marked as her hand marks it, as section 1 says (read:source; only in a run her click began)
  - studio.words (no card) → result: { text } — the words of what she selected on the page; of a box she drew, the page's own text there, else read from the picture by the AI (one AI question); "" when none could be read (read:source)
  - studio.ask (no card, { question?, quotes?: string[], page? }) → result: { done } — handed to 问 AI as her hand hands it: up to 4 quotes (each up to 1200 characters; page: the page of the first) put with the question box, the question (up to 400) written in it and NOT sent: she sends it or changes it (read:source; only in a run her click began)
```

## Check and try what you wrote

With only this folder and Node 20 or later, before the file is installed:

    node check.mjs my-extension.js            can it be installed: the manifest, the permissions, every ctx call
    node check.mjs --run my-extension.js      and what each command would do to the cards of sample.json
    node check.mjs --sample                   the sample's cards (ids to pass to --cards)

`--run` uses the same sandbox and the same rules as Studio, on a copy of the sample study set: each card as it was
and as it would be, what Studio refused and why, what the extension said, and the error of a command that threw.
Options: `--command <id>`, `--cards <id,id>`, `--select "<words>"`, `--args '<json>'` (the command's options), `--json`.

`--again` presses each command a second time, on the copy as its first press left it, and tells what the second
press changed under 再点一次. Use it whenever what was asked says "not twice", "skip the ones already done" or the
like: 卡片没有再变 there is the proof. (Words selected on a page are pressed once: once excerpted they are no longer
selected.)
Exit code 0: nothing failed; 1: the file cannot be installed or a command failed.

The AI is never called. A run that reaches `ctx.ai.run` reports the task and its input; write the answers to a file,
`{ "<taskId>": { ...the task's declared fields... } }` (a list of them for several calls of one task), and run again
with `--answers answers.json`.

A command on words selected on a page (scope 'selection') runs on the first sentence of the sample's first page, or
on `--select "<words>"` (words the sample does not have are taken as selected all the same, and the report says so:
a trial never shows `studio.mark` failing). `--cards` hands over what a selection on the map would: of a card and
cards under it, the upper one alone. `studio.mark`, `studio.words`, `studio.go` and `studio.ask` are done on the copy: an
excerpt is a new card of the report, and a mark on the page, a place she is taken to and words put before 问 AI are
told in a line each.

A trial does the changes without asking: where Studio would first ask her (cards she did not select rewritten or
deleted, section 3), the report shows the change as if she had said yes.

Not shown by a trial, and listed in its report: a command that opens a window, the moments a command runs by itself,
and the abilities of Studio's marked [follows …] above. Those are seen in Studio.

Work until `--run` reports no failure, then hand the file over to be installed.
