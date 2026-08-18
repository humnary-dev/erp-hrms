# Repository Guidelines & Agent Instructions

## Deep-Gemma Integration & Quality Assurance Workflow

When the user asks to use `deep-gemma` for tasks:
1. **User Delegation Model**: The user gives high-level tasks directly to Antigravity. Antigravity delegates scaffolding tasks to `deep-gemma` via `ollama run deep-gemma`.
2. **Mandatory Code Review & Fix**: Antigravity reviews every `deep-gemma` output line-by-line, fixing imports, typos, variable scopes, and struct field names by hand before placing code into the repository.
3. **Empirical Verification**: Antigravity runs test and lint commands (`go test -v ./...`, `npx tsc --noEmit`, `npm run lint`) to ensure 100% build pass before marking task items `[x] DONE` in `todos/`.
4. **Automatic Git Commit & Service Refresh**: Once review and empirical tests pass with 0 errors, Antigravity automatically stages changes and creates a clear conventional commit message (`git commit -m "..."`), then runs `bash restart.sh` to keep running services fresh.

