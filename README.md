# MarginNote Studio Extensions

Explore 12 single-file JavaScript extensions for [MarginNote Studio](https://marginnote.studio). Install one in Studio, adapt an example, or try it offline with the included checker.

[Browse the examples](#examples) · [Read the API contract](CONTRACT.md) · [Run the checker](#try-an-extension-offline)

## Install an extension

1. Open a `.js` file from the table below and download the raw file.
2. In Studio, choose **⋯ → Extensions… → Install from a file…** and select the file.
3. Review the requested permissions and confirm the installation. Installed extensions sync across devices on your account.

Studio already includes most of these extensions. Installing a revised file with the same manifest `id` updates the extension. To keep both versions, give your copy a unique ID such as `pg.my-title` and a distinct display name so you can tell the buttons apart.

## Examples

Start with [Auto Title](auto-title.js) for the shortest example or [Tidy Comments](tidy-comments.js) to try an edit offline without AI.

| Extension | What it does | Uses AI | What to look for in the code |
| --- | --- | :---: | --- |
| [Auto Title](auto-title.js) | Gives an untitled card a short title based on its excerpt. | Yes | Run a command automatically on a new excerpt. |
| [Tidy Comments](tidy-comments.js) | Removes duplicates, merges comments, or moves a selected comment to the top. | No | Edit one card and add a command to a comment. |
| [Handy Actions](handy-actions.js) | Merges cards, copies them as Markdown, or marks them as important. | No | Define multiple commands in one file. |
| [Next Page Without an Excerpt](next-unmarked.js) | Jumps to the next page with no excerpts. | No | Add a document toolbar button and navigate to a page. |
| [Translate Selected Words](translate-words.js) | Translates Chinese into English and other languages into Chinese. Shows the result beside the selection or on the back of a new card. | Yes | Use a text selection, a pop-up, and a custom prompt. |
| [DOI Lookup](doi-lookup.js) | Retrieves the title, authors, journal, and year for a DOI on a card. | No | Query Crossref over the network. |
| [Smart Map Colors](map-color.js) | Colors cards by topic or depth in the mind map. | Yes | Propose changes to many cards at once. |
| [Match Answers](match-answers.js) | Matches entries in an answer key to question cards. | No | Read and annotate pages and configure settings. |
| [Devil's Advocate](devils-advocate.js) | Finds counterexamples, contradictions, and blind spots in an argument. | Yes | Preview suggestions in a side panel before applying them. |
| [Cross-Book Check](cross-book-check.js) | Finds passages in the study set that support a card's claim. | Yes | Search across multiple books. |
| [Picture to Source](picture-to-source.js) | Finds the passage that explains an image or handwritten note on a card. | Yes | Send an image to an AI task. |
| [Map Reasoning](map-reasoning.js) | Extends an argument, identifies gaps, groups cards, or draws conclusions. | Yes | Add child cards under an existing card. |

## Build your own

Read [CONTRACT.md](CONTRACT.md) to see what an extension can read and do. Copy the closest example, change its manifest, and test it with the checker. If you use a coding assistant, give it this folder, including [AGENTS.md](AGENTS.md).

Studio preserves the names and behavior defined in the contract. Eight operations marked `[follows …]` track specific Studio features and may change with them. They cover recall, splitting cards by page, and citation import. None of the 12 examples depend on those operations.

Map Reasoning uses Studio's built-in AI tasks for grouping and drawing conclusions. Its file references those tasks by name. To use a different prompt, define your own AI task as described in the contract.

## Try an extension offline

Download or clone this repository and open a terminal in its root directory. The checker needs **Node.js 20 or later**. It runs without opening Studio or installing dependencies.

```sh
node check.mjs tidy-comments.js
node check.mjs --run tidy-comments.js
```

The first command checks the manifest, permissions, and calls to `ctx` against the contract. The second runs each command in Studio's sandbox on a copy of the [sample study set](sample.json). The report shows proposed edits, status messages, blocked operations, and errors. Your study sets stay untouched.

The sample contains 30 cards and eight source pages. The sample text and much of the checker output are in Chinese. Use `--json` for a structured report.

| Option | Purpose |
| --- | --- |
| `node check.mjs --sample` | List sample cards and their IDs. |
| `--cards sx-cue,sx-encode` | Select specific cards. |
| `--select "forgetting curve"` | Supply selected text instead of the first sentence on the first page. |
| `--command tidy` | Run only the command with this ID. |
| `--again` | Run a command twice to check for duplicate edits. |
| `--args '{"name":"value"}'` | Supply command options as JSON. |

### Test an AI task

The checker prints the task ID and input without contacting an AI service. To simulate an answer, save a JSON object keyed by task ID as `answers.json`. For example, this answer assigns color index 10 to the first card and 2 to the second.

```json
{
  "colors": {
    "principle": "Dark blue for the topic, light blue for its details",
    "lines": ["1|10", "2|2"]
  }
}
```

```sh
node check.mjs --run map-color.js --answers answers.json
```

Use the fields declared by each task. If a task runs more than once, supply an array of answers in call order.

The checker simulates excerpts, marks, page navigation, and handoffs to Ask AI. Test windows, automatic triggers, network requests, and operations marked `[follows …]` inside Studio.

## License

The examples and contract are available under the [MIT License](LICENSE).

**`check.mjs` is distributed separately from the MIT-licensed code.** It is a bundled part of Studio, copyright MarginNote. You may use it free of charge to check and test extensions. The end of the file contains notices for the open-source libraries it includes.
