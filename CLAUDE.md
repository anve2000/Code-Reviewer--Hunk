# AI Code Reviewer

Open-source tool that reviews pull-request diffs with an LLM and posts inline comments. Self-made resume project, built in Node.js over three Sundays (4 hours each). I'm a Node.js backend developer; explain new concepts briefly and give a one-line explanation for every terminal command you ask me to run.

## Plan
- **Sunday 1 (13 Dec 2026): core engine.** CLI that diffs the branch against `main`, filters and chunks files, sends chunks to the LLM, validates JSON, prints comments.
- **Sunday 2 (20 Dec): GitHub integration.** Demo repo with planted-bug PRs, inline comments via Octokit `pulls.createReview`, wrap as a GitHub Action (`action.yml`, `@vercel/ncc`, `pull-requests: write`), basic `.aireview.yml` config, retry with backoff on 429.
- **Sunday 3 (27 Dec): evaluation and polish.** 15–20 planted-bug benchmark with a scoring script, Gemini vs local model comparison, README with GIF and eval table, v1.0 tag, MIT license, demo video.
- **v2 backlog:** codebase context (imports, called functions, tests), GitHub App version, web playground, self-hosted GPU benchmark.

## Architecture
Pipeline: get diff → filter files → chunk → LLM via provider → zod validation → drop comments whose line isn't in the diff → report (console now, PR comments on Sunday 2).

```
src/
  index.js     CLI entry: loads .env from project folder, runs pipeline, filters by MIN_SEVERITY
  diff.js      getDiff (execFileSync, no shell), filter chain, formatHunk (adds real line numbers, returns valid lines), buildChunks (max 150 lines)
  provider.js  OpenAICompatibleProvider (Adapter/Strategy), parseReview, createProvider (Factory)
  prompt.js    zod CommentSchema/ReviewSchema, SYSTEM_PROMPT, buildUserPrompt
```

## Decisions (keep these)
- ES modules (`"type": "module"`). Packages: `openai`, `parse-diff`, `zod`, `dotenv`.
- One `OpenAICompatibleProvider` class for every model. Gemini uses its OpenAI-compatible endpoint (`https://generativelanguage.googleapis.com/v1beta/openai/`); Ollama uses `http://localhost:11434/v1`. Switching models = `PROVIDER` env var, no code change.
- LLM output is untrusted: strip `<think>` blocks and code fences, `JSON.parse` in try/catch, validate with zod, never throw on bad model output.
- Calls go one chunk at a time to stay inside free-tier rate limits.
- Patterns: pipeline, ports and adapters, Strategy, Adapter, Factory, filter chain, dependency injection (planned), validation at the boundary, retry with backoff (Sunday 2). Keep them simple; no class hierarchies where a function array works.

## Config (.env, never committed)
```
PROVIDER=gemini            # or ollama
GEMINI_API_KEY=...
GEMINI_MODEL=...           # exact Flash model ID from AI Studio
OLLAMA_MODEL=qwen3:8b      # qwen3:4b on 8 GB RAM
MIN_SEVERITY=medium
```

## Run
From inside the repo to review: `node path/to/ai-code-reviewer/src/index.js main`

## Status
Sunday 1, Hour 2: diff parsing written, first test run pending. Hour 3 code (prompt.js, provider.js, final index.js) is written in the build guide but not yet run.

## Links
- Build guide (steps + explanations): https://claude.ai/artifact/882XorqHwVf6ER7perfQS8
- Dev log (Google Doc): https://docs.google.com/document/d/1djVqtn1aoIPDDjASSmnRV5pkueu0UfYnotfOOkH9Mzc/edit
