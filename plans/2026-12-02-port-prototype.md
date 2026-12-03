# Port the S3 cost governance prototype

Goal: rebuild the single-file prototype (six screens) as a tested TanStack Start app, with every
total rolled up from dataset-level data instead of typed in by hand.
Not now: deploying, a database, sign-in, real AWS data.

## Steps

1. [x] **Data model + synthetic data.** zod schemas for managers, employees, datasets, partitions,
       approvals and the org chain; the seed is parsed by them at load. — done when: tests prove the
       seed parses and every reference (dataset → employee → manager) resolves.
2. [x] **Rules module, test-first.** Roll-ups (dataset → employee → manager → org), budget status
       and variance, review overdue (30 days), escalation chain, the suggested action per dataset
       (new + high spend > over forecast > stale forecast > tighten retention > none), savings from
       pending requests, and the approvals filter. — done when: `bun test` covers each rule and its edges.
3. [x] **App shell + Overview.** Header nav (Overview, Budgets, Approvals), "View as" manager
       switcher, a synthetic-data notice; KPI cards, spend-trend chart and the manager table, loaded
       through a server function. — done when: the page renders and an e2e test checks the KPIs.
4. [x] **Team and person pages.** Manager team (spend by person, review status) and a person's
       datasets (suggested actions, spend by type, escalation chain, forecast notes). — done when: e2e
       clicks Overview → team → person.
5. [x] **Dataset detail, approvals and budgets.** Dataset facts, partition-age chart, cleanup
       request form; approvals queue with filters and approve/reject; budget editor with a live
       spend-vs-budget chart. Changes live in the browser only, labelled as a demo. — done when: e2e
       approves a request and edits a budget.
6. [x] **Design pass.** Mobbin/Refero references for the dashboard, tables and approval flow;
       light and dark; axe checks green in the browser tests. — done when: `bun run test:e2e` passes.
7. [x] **Docs and ship.** README for recruiters (screenshot, why, decisions, run in 60 seconds),
       `docs/` (one-pager, decision log, roadmap, résumé bullet), MIT licence; push. — done when: the
       check passes and CI is green on GitHub.

## Later

- Load real AWS Cost and Usage Report / S3 Storage Lens exports (CSV) instead of synthetic data.
- Persist notes, budgets and decisions in D1; sign-in with manager/employee roles.
- Scheduled reminders and escalation emails for missed monthly reviews.
- Deploy a live demo with `cf deploy`.
