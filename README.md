# S3 Cost Governance

[![check](https://github.com/mprathirao-stack/s3-cost-governance/actions/workflows/check.yml/badge.svg)](https://github.com/mprathirao-stack/s3-cost-governance/actions/workflows/check.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

Shows who owns every dollar of S3 storage spend, which teams are over budget, and what to clean up
next, with an approval step before anything is deleted. Built for platform, FinOps and finance
teams who run monthly storage reviews with engineering managers.

![The overview on synthetic data: $698,056 a month in S3 spend, a short guide with three things to try, 3 of 6 teams over budget, 6 reviews overdue, $15,350 a month in cleanup savings awaiting a decision](docs/img/overview.png)

**Try it live at [s3.mprathi.com](https://s3.mprathi.com)**, or run it locally in 60 seconds with the commands [below](#run-it-in-60-seconds). All
data is synthetic, for a fictional company.

## Why I built this

Storage is the cloud bill nobody owns. Buckets outlive the projects that made them, retention is
set once and never revisited, and when finance asks why spend keeps rising, nobody can
say which team, which dataset, or what would bring it down.

As a technical product manager I owned storage-governance products that let teams forecast storage
demand, manage budgets and find optimization opportunities. This project rebuilds the core of that
workflow from scratch with synthetic data:

1. **Attribute** every dataset to an owner, every owner to a manager, every manager to a budget.
2. **Flag** what needs attention: over budget, over forecast, new and expensive, data nobody reads.
3. **Act** through a request that the manager approves, so savings are proposed by the people who
   know the data and signed off by the people who own the budget.
4. **Escalate** reviews that are overdue, up the reporting chain, until someone looks.

It speaks to **technical program and product roles in cloud cost management (FinOps), data
platforms and infrastructure governance**: ownership and attribution, budgets and variance,
policy as code, and approval workflows with an audit trail.

## What I decided

| Decision                                                                                 | Why                                                                                                                                            | Trade-off                                                                                                 |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Every total rolls up from datasets**                                                   | The prototype had manager totals typed in by hand, and they didn't match the datasets. One source of truth means the numbers always reconcile. | Rolling up on every view costs a little compute; trivial at this size, and a real version would cache it. |
| **One suggested action per dataset**, in a fixed priority order                          | A list of ten warnings gets ignored. One clear next step ("Tighten retention from 365d to 180d") gets done.                                    | Lower-priority issues hide until the top one is fixed.                                                    |
| **Policy values in one place** (30-day review, $20k "high spend", 5% forecast tolerance) | Thresholds are business decisions, not code details; they should be easy to find and change.                                                   | They're constants for now, not settings a finance user can edit.                                          |
| **Cleanup goes through approval, never straight to delete**                              | Deleting data can't be undone. The owner knows the data; the manager owns the budget. Both should agree.                                       | Slower than automatic lifecycle rules, on purpose.                                                        |
| **Savings are labelled estimates** (storage scales with the days kept)                   | Real savings depend on storage class, request and transfer costs. An honest estimate beats a precise-looking wrong number.                     | It overstates savings for data that's read often.                                                         |
| **Over-allocation is a check of its own**                                                | Two managers handed out more budget to their people than finance gave them. That's a planning problem worth flagging, not a bug to hide.       | One more status to explain.                                                                               |

Each decision is written up in [`docs/decisions.md`](docs/decisions.md).

## Results (synthetic data)

- **Six screens**: org overview, a manager's team, a person's datasets, dataset detail, budgets and
  the approvals queue, over 6 teams, 16 people and 34 datasets.
- **Finds what needs attention:** on the sample month, 3 of 6 teams over budget (the org is $88,056 a
  month over its combined team budgets), 6 storage reviews overdue, 2 managers over-allocated, and 5 cleanup requests
  worth an estimated $15,350 a month waiting for a decision.
- **Interactive:** approve or reject requests, propose a retention change, edit budgets; every
  number and status on every page updates at once. Changes stay in your browser tab, and
  "Reset the demo" puts everything back.
- **Ready for a first visit:** a short guide on the overview says what the app is and where to
  click first; the approvals queue filters by team and downloads as CSV for a finance
  spreadsheet; an unknown dataset, team or person address is a real 404.
- **Quality:** 71 unit tests on the rules, data model and CSV export, 33 browser tests (Playwright) that click
  through the workflows and check accessibility with axe in light and dark mode. Lint, strict
  types and a production build run on every push.

All numbers come from made-up data. They show the rules work, not how a real company's bill looks.

<p>
  <img src="docs/img/approvals.png" alt="The approvals queue: five pending cleanup requests with filters for status, type, team and search, and a Download CSV button" width="49%">
  <img src="docs/img/dataset-dark.png" alt="A dataset's page in dark mode: a suggested retention change, its facts, and a chart of data by last read" width="49%">
</p>

## Tech stack

TypeScript (strict) · React 19 · TanStack Start and Router · Tailwind CSS · shadcn/ui and Recharts ·
zod · Cloudflare Workers · Bun · Biome · Playwright and axe

## Run it in 60 seconds

Needs [Bun](https://bun.sh) and [Node.js](https://nodejs.org) (the Cloudflare CLI runs on it).

```bash
git clone https://github.com/mprathirao-stack/s3-cost-governance && cd s3-cost-governance
bun install && bun add -g cf
cp .dev.vars.example .dev.vars
bun run dev            # open http://localhost:3000
```

Other commands: `bun run check` (lint, types, unit tests, production build) and `bun run test:e2e`
(browser tests; the first time on Linux ARM, run `bunx playwright install chromium`).

## How it works

```mermaid
flowchart LR
    S["seed.ts<br/>synthetic data"] -->|"checked by zod"| P["Portfolio<br/>validated"]
    P --> R["rules.ts<br/>roll-ups, budgets,<br/>actions, approvals"]
    R --> V["Pages<br/>overview, team, person,<br/>dataset, budgets, approvals"]
```

- **`src/lib/model.ts`**: the data model as zod schemas: managers, employees, datasets, partition
  ages, approvals and the reporting chain. Loading checks every reference (a dataset's owner
  exists, an owner's manager exists) and fails loudly if one is missing.
- **`src/lib/rules.ts`**: all the business logic, as plain functions with tests next to them:
  spend roll-ups, budget status and variance, overdue reviews and escalation, the one suggested
  action per dataset, savings estimates, and proposing and deciding cleanup requests.
- **`src/lib/csv.ts`**: turns the approvals queue into a CSV file (quoted per RFC 4180, and
  text a spreadsheet would run as a formula is defused).
- **`src/server/portfolio.ts`**: a server function that loads the data, so the first page arrives
  already rendered.
- **`src/components/app/demo.tsx`**: holds the demo's changes (decisions, budgets, notes) in the
  browser tab and recomputes everything through the same rules.
- **`src/routes/`**: one file per page.

### Data model

```mermaid
erDiagram
    MANAGER ||--o{ EMPLOYEE : "allocates budget to"
    EMPLOYEE ||--o{ DATASET : owns
    DATASET ||--o{ APPROVAL : "cleanup requests"
    MANAGER {
        string team
        number budget "monthly, from finance"
    }
    EMPLOYEE {
        number budget "monthly, from the manager"
        date lastReviewedAt "missing means never"
    }
    DATASET {
        string s3Path
        string type "Raw logs, Analytics, Backups"
        string environment "Prod, Staging, Dev"
        number spend "monthly"
        number lastAccessedDays
        number currentRetentionDays
        number suggestedRetentionDays
    }
    APPROVAL {
        string type "retention_change or deletion"
        string status "pending, approved, rejected"
        number estimatedSavings "monthly, an estimate"
    }
```

Every dollar rolls up the same chain: dataset → owner → manager → org.

### A cleanup request's life

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Pending: owner proposes a cleanup
    Pending --> Approved: approved in the queue
    Pending --> Rejected: rejected in the queue
    Approved --> [*]
    Rejected --> [*]
```

Nothing is deleted without a decision, a dataset can have only one retention change waiting at a
time, and a request that's already been decided can't be decided again (each rule is tested).

## What's next

See [`docs/roadmap.md`](docs/roadmap.md): import real AWS Cost and Usage Report and S3 Storage Lens
exports, save decisions in a database with sign-in by role, and reminder emails for overdue reviews.

## Docs

- [`docs/one-pager.md`](docs/one-pager.md): the problem, users, success metrics and scope
- [`docs/decisions.md`](docs/decisions.md): the decision log
- [`docs/roadmap.md`](docs/roadmap.md): milestones
- [`docs/resume-and-linkedin.md`](docs/resume-and-linkedin.md): résumé bullet and LinkedIn blurb

## License

MIT. See [LICENSE](LICENSE).
