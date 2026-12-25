# For an AI asked to write a MarginNote Studio extension

1. Read `CONTRACT.md`: it is everything an extension can read and do. Nothing outside it exists.
2. Copy the example nearest to what is asked (`README.md` lists them; `auto-title.js` is the shortest) and change it.
3. Run `node check.mjs --run your-file.js` and mend the file until no line begins with ✗. A run that asks the AI tells you the task and its input: write the answers to a JSON file and run again with `--answers`.
4. Asked for something that must not happen twice ("skip the ones already done")? Add `--again`: it presses each command a second time and tells what changed then. Other cards: `--cards` (ids from `node check.mjs --sample`); other words selected on a page: `--select "…"`.

One extension is one `.js` file. Do not read `check.mjs`: it is a bundle, and the rules it applies are the ones in `CONTRACT.md`.
