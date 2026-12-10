# S3 Cost Governance

[![check](https://github.com/mprathirao-stack/s3-cost-governance/actions/workflows/check.yml/badge.svg)](https://github.com/mprathirao-stack/s3-cost-governance/actions/workflows/check.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

A proof of concept, on synthetic data, that shows who owns every dollar of S3 storage spend, why it changed since last month, which teams are
over budget and what to clean up next. Every cleanup, from moving cold data to a cheaper storage
class to deleting it, goes through an approval chain with an audit trail. Built for platform, FinOps
(cloud cost management) and finance teams who run monthly storage reviews with engineering managers.

![The overview on synthetic data: $730,056 a month in S3 spend, $120,056 over the combined team budgets with $32,000 of it unowned, a short guide with three things to try, 3 of 6 teams over budget, 6 reviews overdue, $15,350 a month in cleanup savings awaiting a decision](docs/img/overview.png)

**Try it live at [s3.mprathi.com](https://s3.mprathi.com)**, or run it locally in 60 seconds with the commands [below](#run-it-in-60-seconds). It's a
proof of concept: the company, people, photos, datasets and dollars are all synthetic, and it isn't
connected to AWS or any real account.

## Why I built this

Storage spend often has no clear owner. Buckets outlive the projects that made them, retention is
set once and never revisited, and when finance asks why spend keeps rising, nobody can
say which team, which dataset, or what would bring it down.

As a technical product manager I owned storage-governance products that let teams forecast storage
demand, manage budgets and find optimization opportunities. This project rebuilds the core of that
workflow from scratch with synthetic data:

1. **Attribute** every dataset to an owner, every owner to a manager, every manager to a budget.
2. **Flag** what needs attention: over budget, over forecast, new and expensive, data nobody reads.
3. **Act** through a request that the manager approves (and the senior manager, for deletions and
   big savings). The people who know the data propose the savings, the people who own the budget
   sign them off, and every signature is kept on record.
4. **Escalate** reviews that are overdue, up the reporting chain, until someone looks.

It speaks to **technical program and product roles in cloud cost management (FinOps), data
platforms and infrastructure governance**: ownership and attribution, budgets and variance,
storage-class optimization, spend anomalies, editable policy rules, and approval workflows with
an audit trail.

## What I decided

| Decision                                                                                                                                   | Why                                                                                                                                                                                                                                         | Trade-off                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Every total rolls up from datasets**                                                                                                     | The prototype had manager totals typed in by hand, and they didn't match the datasets. One source of truth means the numbers always reconcile.                                                                                              | Rolling up on every view costs a little compute; trivial at this size, and a real version would cache it.     |
| **One suggested action per dataset**, in a fixed priority order                                                                            | People skip a list of ten warnings. They act on one clear next step ("Tighten retention from 365d to 180d").                                                                                                                                | Lower-priority issues hide until the top one is fixed.                                                        |
| **Policy is data, edited on a page of sentences** (30-day review, $20k "high spend", spike lines, storage-class days, approval thresholds) | Thresholds are business decisions, so finance should be able to read and change them. Each line shows its live effect ("6 people overdue now").                                                                                             | In the demo anyone can edit them; a real version limits that to a finance or platform owner.                  |
| **Cleanup goes through approval, never straight to delete**                                                                                | Deleting data can't be undone. The owner knows the data; the manager owns the budget. Both should agree.                                                                                                                                    | Slower than automatic lifecycle rules, on purpose.                                                            |
| **Savings are labelled estimates** (storage scales with the days kept)                                                                     | Real savings depend on storage class, request and transfer costs. So the app labels the number an estimate instead of showing false precision.                                                                                              | It overstates savings for data that's read often.                                                             |
| **Move cold data before deleting it** (Infrequent Access after 90 days unread, Glacier after 180)                                          | Moving can be undone; deleting can't. It's the lowest-risk saving, so the app suggests it first.                                                                                                                                            | Savings use S3 list prices and leave out retrieval fees, so they run high for data still read now and then.   |
| **Unowned storage counts in the total**                                                                                                    | Spend nobody claims is still on the bill. Leaving it out made v1.0's total look better than the truth.                                                                                                                                      | The headline total went up by $32,000 a month compared with v1.0.                                             |
| **Deletions and savings of $5,000 a month or more need two signatures**, and a rejection needs a reason                                    | The approval rules are written as policy, and every signature is kept with its date and comment, like a real control.                                                                                                                       | Slower for big changes, on purpose. In the demo, whoever clicks signs as whoever's turn it is.                |
| **Owners come from the catalog, not the bill's tags**                                                                                      | The bill says which prefix was charged; tags drift and go missing. Each line goes to the catalogued dataset whose path holds it, and nothing is dropped silently: every line is charged, left out (tax, credits) or rejected with a reason. | A prefix nobody catalogued can't be charged to anyone until it's added; the rejected-lines report says which. |
| **Over-allocation is a check of its own**                                                                                                  | Two managers handed out more budget to their people than finance gave them. The app flags it as a planning problem instead of hiding it.                                                                                                    | One more status to explain.                                                                                   |

Each decision is written up in [`docs/decisions.md`](docs/decisions.md).

## Results (synthetic data)

- **Nine screens**: org overview, a manager's team, a person's datasets, dataset detail, budgets,
  the approvals queue with a review panel, unowned storage, the policy, and an import from AWS's
  own exports. The demo company has 6 teams, 16 people, 34 datasets and 4 unowned prefixes.
- **Explains the bill:** $730,056 a month, up $75,056 from last month: $42,100 from two new
  datasets, $34,213 of growth, $5,157 of reductions (two approved cleanups among them) and $3,900
  from unowned storage. The walk adds up to the dollar, and the data won't load if it doesn't.
- **Finds what needs attention:** 3 of 6 teams over budget, 6 storage reviews overdue,
  4 spend spikes, $32,000 a month (4%) with no owner, and an estimated $110,851 a month from moving
  cold data in 10 datasets to cheaper storage classes, without deleting anything.
- **Governs the change:** 5 cleanup requests waiting, 4 of them needing a second signature under
  the policy. Rejecting needs a reason. Each decision is kept with its date, role and comment, and
  goes out in the CSV export.
- **Loads a month from AWS's own exports:** a mock Cost and Usage Report (S3 split cost
  allocation, 82 lines) and a mock Storage Lens export (79 rows), in AWS's column format, that
  visitors can open and download. The import rebuilds every team's spend to the dollar, and the
  bill reconciles to the cent: $730,056.00 charged, plus $1,523.06 left out (tax, a credit, an EC2
  line), plus $1,662.37 rejected, equals $733,241.43. Five deliberately broken lines are listed with
  a reason each and download as a CSV.
- **Interactive:** claim unowned storage, request a storage class change, approve or reject with a
  comment, propose a retention change, edit budgets and every policy line; every number and
  status updates at once. Changes stay in your browser tab, and "Reset the demo" puts everything back.
- **Quality:** 146 unit tests on the rules, data model, CSV import and export, the AWS import, team
  marks and form errors, and 54 browser tests (Playwright) that click through the workflows and
  check accessibility with axe in light and dark mode. Lint, strict types, both test suites and a
  production build run in CI on every push.

All numbers come from made-up data. They show the rules work, not how a real company's bill looks.

<p>
  <img src="docs/img/spend-change.png" alt="Why spend changed: last month's $655,000 walks to this month's $730,056 through new datasets, growth, reductions and unowned storage, beside the biggest movers with a reason each, 96% of spend with an owner, and $110,851 a month from cheaper storage classes" width="100%">
</p>
<p>
  <img src="docs/img/approvals.png" alt="A cleanup request open in the review panel: the approval chain from the owner to the manager and then the senior manager, why a second approver is needed, the activity log, and a comment box with Reject and Approve" width="49%">
  <img src="docs/img/dataset-dark.png" alt="A dataset's page in dark mode: a suggestion to move 22.5 TB to cheaper storage classes with the reason, its facts, data by last read, and the storage class and retention panels" width="49%">
</p>
<p>
  <img src="docs/img/import.png" alt="The import from mock AWS exports: the bill reconciles to the cent, $730,056.00 charged plus $1,523.06 left out plus $1,662.37 rejected equals $733,241.43, and every team's spend from the import matches the app" width="100%">
</p>
<p>
  <img src="docs/img/policy.png" alt="The policy page: each rule written as a sentence with its number inside, and its live effect, such as 6 people overdue now or $110,851 a month across 10 datasets" width="100%">
</p>

## Tech stack

TypeScript (strict) · React 19 · TanStack Start, Router and Form · Tailwind CSS · shadcn/ui and Recharts ·
zod · Cloudflare Workers · Bun · Biome · Playwright and axe · IBM Plex type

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
    A["Mock AWS exports<br/>CUR + Storage Lens"] -->|"aws-import.ts"| P
    P --> R["rules.ts<br/>roll-ups, budgets,<br/>actions, approvals"]
    R --> V["Pages<br/>overview, team, person,<br/>dataset, budgets, approvals"]
```

- **`src/lib/model.ts`**: the data model as zod schemas: managers, employees, datasets, partition
  ages, approvals and the reporting chain. Loading checks every reference (a dataset's owner
  exists, an owner's manager exists) and fails loudly if one is missing.
- **`src/lib/rules.ts`**: all the business logic, as plain functions with tests next to them:
  spend roll-ups and ownership coverage, budget status and variance, overdue reviews and
  escalation, the storage-class plan (`tieringPlan`), the walk from last month's spend
  (`spendChange`), spikes, the one suggested action per dataset with its reason, savings
  estimates, and the approval chain (`approvalSteps`, `decideApproval`).
- **`src/lib/csv.ts`**: reads CSV, and turns the approvals queue into a CSV file (quoted per RFC
  4180, and text a spreadsheet would run as a formula is defused).
- **`src/lib/aws-import.ts`**: imports a Cost and Usage Report (charges each S3 line to the
  catalogued dataset whose path holds it, in whole cents) and a Storage Lens export (size and
  storage class per dataset), with a reason for every line it leaves out or rejects.
- **`src/lib/sample-exports.ts`**: builds the two mock exports from the demo company;
  `bun run samples` writes them to `public/sample/`, and a test fails if they drift from the data.
- **`src/server/portfolio.ts`**: a server function that loads the data, so the first page arrives
  already rendered.
- **`src/components/app/demo.tsx`**: holds the demo's changes (decisions, budgets, notes, policy
  edits, claims) in the
  browser tab and recomputes everything through the same rules.
- **`src/routes/`**: one file per page.

### Data model

```mermaid
erDiagram
    MANAGER ||--o{ EMPLOYEE : "allocates budget to"
    EMPLOYEE ||--o{ DATASET : owns
    DATASET ||--o{ APPROVAL : "cleanup requests"
    APPROVAL ||--o{ DECISION : "signatures, in order"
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
        number lastMonthSpend "reconciles to last month's bill"
        string storageClass "Standard, Infrequent Access, Glacier IR"
        number lastAccessedDays
        number currentRetentionDays
        number suggestedRetentionDays
    }
    APPROVAL {
        string type "retention_change, deletion or tier_change"
        string status "pending, approved, rejected"
        number estimatedSavings "monthly, an estimate"
    }
    DECISION {
        string role "Manager or Senior Manager"
        string by
        date on
        string comment "required to reject"
    }
```

Every dollar rolls up the same chain: dataset → owner → manager → org. Storage nobody has claimed
(`UnownedPrefix`) counts in the org total until someone claims it and it becomes a dataset.

### A cleanup request's life

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Pending: owner proposes a cleanup
    Pending --> Pending: manager signs, senior manager still to sign
    Pending --> Approved: last required signature
    Pending --> Rejected: any approver, with a reason
    Approved --> [*]
    Rejected --> [*]
```

Nothing changes until a request is approved. Each of these rules has a unit test:

- A dataset can have only one request of each kind waiting at a time.
- A rejection needs a reason.
- A request that's already been decided can't be decided again.

## What's next

See [`docs/roadmap.md`](docs/roadmap.md): import your own export in the browser (and the CUR 2.0
column names), save decisions in a database with sign-in by role, and reminder emails for overdue reviews.

## Docs

- [`docs/one-pager.md`](docs/one-pager.md): the problem, users, success metrics and scope
- [`docs/decisions.md`](docs/decisions.md): the decision log
- [`docs/roadmap.md`](docs/roadmap.md): milestones
- [`docs/resume-and-linkedin.md`](docs/resume-and-linkedin.md): résumé bullet and LinkedIn blurb

## Credits

- Type: [IBM Plex](https://github.com/IBM/plex) Sans and Mono, SIL Open Font License.
- Headshots, the iceberg logo and the team icons: AI-generated for this demo on a local image model (Flux.2). The
  headshots are fictional people, not photos of real people.
- The Amazon S3 icon is AWS's architecture icon, shown unaltered to name the data source. Amazon
  S3 and AWS are trademarks of Amazon.com, Inc. or its affiliates. This project is not affiliated
  with or endorsed by AWS.

## License

MIT for the code. See [LICENSE](LICENSE).
