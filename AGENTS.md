# Repository Guidelines & Agent Instructions

## Autonomous Execution Mode & Deep-Gemma Quality Workflow

Antigravity operates in **Full Autonomous Execution Mode** for all tasks in this repository:

1. **Autonomous Task Execution**: Antigravity proceeds end-to-end without blocking on intermediate prompts or asking for redundant confirmations.
2. **Deep-Gemma Scaffolding**: Scaffolding tasks are delegated to `deep-gemma` via `ollama run deep-gemma`.
3. **Mandatory Code Review & Fix**: Antigravity reviews every `deep-gemma` output line-by-line, fixing imports, typos, variable scopes, and struct field names before placing code into the repository.
4. **Empirical Verification**: Antigravity runs test and lint commands (`go test -v ./...`, `npx tsc --noEmit`, `npm run lint`) to ensure 100% build and lint pass before marking task items `[x] DONE` in `todos/`.
5. **Automatic Git Commit & Service Refresh**: Once review and empirical tests pass with 0 errors, Antigravity automatically stages changes, creates a clear conventional commit message (`git commit -m "..."`), and runs `bash restart.sh` to keep running services fresh.
