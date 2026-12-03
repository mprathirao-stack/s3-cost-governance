# Decision log

**D1. Every total rolls up from datasets.** The original single-file prototype stored manager
totals and the org trend as typed-in numbers, and they didn't match the sum of the datasets. Now the
dataset is the only place spend is recorded; person, team and org totals are computed from it.
Trade-off: recomputed on every view, which is trivial at this size and would be cached at scale.

**D2. The data is validated when it loads.** zod schemas describe every record, and a check makes
sure every reference resolves (each dataset's owner exists, each owner's manager exists, ids are
unique). Bad data fails loudly at load instead of showing a wrong total. Trade-off: one bad row
stops the whole load; for real imports, a report of rejected rows would be kinder.

**D3. One suggested action per dataset, in priority order.** New and high spend, then over
forecast, then a forecast that may be stale, then tighten retention, else nothing. People act on
one clear next step; a list of warnings gets ignored. Trade-off: lower-priority issues stay hidden
until the top one is dealt with.

**D4. Policy values live in one object** (`POLICY` in `src/lib/rules.ts`): 30-day review cycle,
45 days as "new", $20,000 a month as "high spend", 5% over-forecast tolerance, 25% variance as a
stale forecast. They are business decisions and should be easy to find and change. Trade-off:
they're code constants, not settings a finance user can edit (on the roadmap).

**D5. Cleanup is a request, not a delete.** The owner proposes a shorter retention; the manager
approves or rejects it. The rules refuse a change that isn't shorter, a fractional number of days,
and a second pending request for the same dataset. Trade-off: slower than automatic lifecycle
rules, on purpose, because deleted data can't come back.

**D6. Savings are estimates, and say so.** A retention change is assumed to save in proportion to
the days of data no longer kept. Real savings depend on storage class, requests and transfer.
Trade-off: overstates savings for data read often; the label tells the reader.

**D7. Over-allocation is its own check.** In the synthetic data two managers handed out more
budget to their people than finance gave them. Rather than hide it, the app flags it, because it
is a real planning problem. Trade-off: one more status for people to learn.

**D8. Server-rendered, with demo changes kept in the browser tab.** Pages load their data through
a server function, so the first view arrives rendered. Approvals, budget edits and notes are held
in the tab and recomputed through the same rules, so the demo is interactive without a database.
Trade-off: refreshing resets the demo; a database is on the roadmap.

**D9. Accessibility is tested, not assumed.** Every status has an icon and a word, never colour
alone; every input has a label. Browser tests run axe on every page in light and dark mode, which
caught low-contrast badges and unlabelled links during the build. Trade-off: badge colours are
more muted than a designer might first pick.
