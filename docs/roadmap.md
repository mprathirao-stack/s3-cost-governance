# Roadmap

Progress is tracked on GitHub: [milestones](https://github.com/mprathirao-stack/s3-cost-governance/milestones?state=all) for each stage below, and [issues](https://github.com/mprathirao-stack/s3-cost-governance/issues) for the work in each.

| Milestone             | What                                                                                                                                                                                           | Status                                           |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| M1. Prototype         | Single-file HTML mock of the six screens                                                                                                                                                       | Done (in git history)                            |
| M2. Rebuild           | Data model, rules with tests, six screens, browser and accessibility tests, docs                                                                                                               | Done                                             |
| v1.1 Governance depth | Storage-class tiering, unowned storage and claiming, "why spend changed", group-by, spikes, approval chain with audit trail, editable policy                                                   | Done                                             |
| v1.2 Visual identity  | IBM Plex type, flat ruled panels, one accent, realistic names, generated headshots, team keys, own logo (D19)                                                                                  | Done                                             |
| v1.3 Iceberg identity | Generated iceberg mark and team icons, palette from it, storage classes in water colours, faces beside names and on charts, TanStack Form, proof-of-concept labels, new link preview (D20–D22) | Done                                             |
| M3. Real data         | Import a Cost and Usage Report (S3 split cost allocation) and a Storage Lens export, shown with mock files visitors can open; reconcile to the cent; report rejected rows (D23–D24)            | Done                                             |
| M3.1 Your own file    | Import a visitor's own export in the browser (never uploaded); CUR 2.0 column names                                                                                                            | Next                                             |
| M4. Save and sign in  | Save decisions, budgets and notes in a database (Cloudflare D1); manager and owner roles, checked on the server                                                                                | Planned                                          |
| M5. Reminders         | Scheduled reminders and escalation emails for overdue reviews                                                                                                                                  | Planned                                          |
| M6. Hosted demo       | Deploy to Cloudflare Workers with the synthetic data. Prep done: link previews, phone layout, first-visit guide, CSV export, real 404s                                                         | Live at [s3.mprathi.com](https://s3.mprathi.com) |

## What I'd do differently

- Start from the data model and the rules, not the screens. The prototype's mismatched totals came
  from designing pages first.
- Agree the policy thresholds with finance before building the flags; they decide what "needs
  attention" means.
