# Humnary ERP HRMS

Employee edit flow with **field-change detection** and **auto-filled audit trail verification**.

## Features

- Employee directory and edit form
- Live detection of changed fields while editing
- Audit trail entries auto-filled from detected changes on save
- Verification that stored audit changes match a fresh detection pass

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), go to **Employees**, edit a record, change fields, and save. The side panel shows live detection and verified audit history.

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm test` | Run field-change / audit verification unit tests |
| `npm run lint` | ESLint |

## How audit verification works

1. Compare the original employee snapshot to the submitted values (`detectFieldChanges`).
2. Auto-fill an audit trail entry with `{ field, oldValue, newValue }` for each change.
3. Re-run detection against the persisted before/after snapshots and mark the entry `verified` or `mismatch`.
