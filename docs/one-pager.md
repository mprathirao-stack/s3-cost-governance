# One-pager: S3 Cost Governance

## Problem

S3 spend grows quietly. Datasets outlive the projects that created them, retention is set once and
never revisited, and spend is reported per account or bucket rather than per owner. When a team
goes over budget, nobody can say which datasets caused it or what would bring it back.

## Users

| User                         | What they need                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| **Dataset owner** (engineer) | See my datasets, what each costs, and the one thing worth doing; propose a cleanup.                |
| **Engineering manager**      | See my team against its budget, who hasn't reviewed their storage, and approve or reject cleanups. |
| **Finance / FinOps**         | Set budgets, see which teams are over, and see savings in the pipeline.                            |
| **Leadership**               | One number for org spend, and an escalation path when reviews are missed.                          |

## Success metrics (for a real rollout)

- Share of spend with a named owner (target: all of it).
- Teams within budget at month end.
- Storage reviews done on time (every 30 days).
- Savings approved per month, and the time from request to decision.

## Scope

**In:** attribution (dataset → owner → manager → org), unowned storage and claiming it, budgets
and variance, over-allocation, the month-over-month spend walk and spikes, suggested action per
dataset with its reason, storage-class tiering, retention proposals, the approvals queue with a
two-step chain and audit trail, an editable policy, overdue reviews with escalation, forecast
review notes, and importing a month from AWS's own exports (a Cost and Usage Report and a
Storage Lens export, shown with mock files) with every line charged, left out or rejected.
Synthetic data; changes stay in the browser.

**Not now:** connecting to a real AWS account, importing your own file, saving to a database, sign-in and roles, notifications, automatic
deletion. See [`roadmap.md`](roadmap.md).
