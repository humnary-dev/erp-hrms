# Humnary ERP HRMS

Employee edit with field-change audit verification, plus a **termination board** for offboarding workflow.

## Features

- Employee directory and edit form
- Live field-change detection and verified audit trail auto-fill
- Termination board (Kanban): Requested → Notice → Clearance → Exit interview → Completed

## Quick start

```bash
npm install
npm run dev
```

- Employees: [http://localhost:3000/employees](http://localhost:3000/employees)
- Termination board: [http://localhost:3000/terminations](http://localhost:3000/terminations)

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm test` | Unit tests |
| `npm run lint` | ESLint |
