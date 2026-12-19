# AI Code Reviewer

An open-source tool that reviews pull-request diffs with an LLM and posts inline comments. Built in Node.js (ES modules).

> **Status:** early development. This README covers the first commit: the diff engine in [`src/diff.js`](src/diff.js). The LLM provider, prompts, CLI and GitHub integration come in later commits.

## What this commit adds

`src/diff.js` turns a git branch into small, line-numbered pieces that an LLM can review one at a time.

| Function | What it does |
|---|---|
| `getDiff(base = 'main')` | Runs `git diff <base>...HEAD` and returns the diff as text. Uses `execFileSync` with an args array (no shell), so `base` cannot inject commands. |
| `buildChunks(diffText)` | Parses the diff, drops files that aren't worth reviewing, and groups each file's hunks into chunks of at most 150 lines. Returns `{ file, text, validLines }[]`. |
| `formatHunk(hunk)` *(internal)* | Numbers each line of a hunk for the LLM and records which new-file lines GitHub will accept comments on. |

Files skipped by the filter chain: deleted files, lockfiles (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`), `dist/`, `build/`, `node_modules/` and `coverage/` folders, and images, PDFs, minified JS and source maps.

## Terms used in the code

| Term | Meaning |
|---|---|
| **file** | One changed file in the diff. |
| **hunk** | One block of nearby changes inside a file. Git creates these. (`parse-diff` calls them `file.chunks`.) |
| **chunk** | A group of hunks from the *same file*, at most 150 lines, sent to the LLM in one call. `buildChunks` creates these. |
| **current** | The chunk being filled right now inside `buildChunks`. |
| **size** | Number of lines in the hunk being considered. |
| **lineCount** | Number of lines already in `current`. |

## How it works

### 1. Hunks in, chunks out

Git splits a file's changes into hunks. `buildChunks` regroups them into chunks that fit the line limit. A hunk is never split, and chunks never mix files.

![Git hunks grouped into LLM-sized chunks](docs/01-hunks-to-chunks.svg)

### 2. The packing loop in `buildChunks`

This is a greedy, order-preserving **Next-Fit bin-packing** pass. Only one chunk (`current`) is open at a time. If the next hunk would push it past 150 lines, the chunk is closed and a new one starts. The `lineCount > 0` check stops an empty chunk from being pushed when a single hunk is larger than the limit (that hunk then becomes an oversized chunk on its own).

![Flowchart of the buildChunks loop](docs/02-build-chunks-flow.svg)

### 3. What `formatHunk` produces

Added and unchanged lines get their new-file line number and are recorded as commentable. Deleted lines get no number because they no longer exist in the new file.

![formatHunk turns parse-diff changes into numbered text and valid line numbers](docs/03-format-hunk.svg)

## Setup

```bash
npm install
```

Dependencies: `parse-diff` (parses git's diff text into objects), `openai`, `zod` and `dotenv` (used by later commits).

Quick check from a repo that has a branch to review:

```bash
node --input-type=module -e "import { getDiff, buildChunks } from './src/diff.js'; console.log(buildChunks(getDiff('main')))"
```

## Roadmap

1. Core engine: diff, filter, chunk, LLM call, JSON validation, console report.
2. GitHub integration: inline PR comments and a GitHub Action.
3. Evaluation on planted-bug PRs and polish.

## Known limits

- A single hunk larger than 150 lines is not split, so its chunk can exceed the limit.
- The model only sees changed lines plus git's default context, not the whole file.
- `base` is passed to git as an argument. Validate it if it ever comes from an untrusted source, because a value starting with `-` would be read by git as an option.
