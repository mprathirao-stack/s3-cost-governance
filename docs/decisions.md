# Decision log

**D1. Every total rolls up from datasets.** The original single-file prototype stored manager
totals and the org trend as typed-in numbers, and they didn't match the sum of the datasets. Now the
dataset is the only place spend is recorded; person, team and org totals are computed from it.
Trade-off: recomputed on every view, which is trivial at this size and would be cached at scale.

**D2. The data is validated when it loads.** zod schemas describe every record, and a check makes
sure every reference resolves (each dataset's owner exists, each owner's manager exists, ids are
unique). Bad data fails loudly at load instead of showing a wrong total. Trade-off: one bad row
stops the whole load; for real imports, a report of rejected rows would be kinder.

**D3. One suggested action per dataset, in priority order.** New and high spend, then a spend
spike, then over forecast, then a forecast that may be stale, then a cheaper storage class, then
tighten retention, then "forecast on track", else nothing: problems before opportunities, and
opportunities before good news. Since v1.1 each suggestion also says why ("Recommended because 30
TB hasn't been read in 90+ days"), so nobody has to trust a label. People act on
one clear next step and tend to skip a long list of warnings. Trade-off: lower-priority issues stay hidden
until the top one is dealt with.

**D4. Policy values live with the data, and anyone can edit them** (`policy` in the portfolio,
edited on the Policy page since v1.1): 30-day review cycle, 45 days as "new", $20,000 a month as
"high spend", 5% over-forecast tolerance, 25% stale-forecast gap, spike lines, storage-class day
lines and approval thresholds. They are business decisions, so the page writes each one as a
sentence and shows its live effect ("6 people overdue now"). Trade-off: in the demo anyone can
change them; a real version would limit that to a finance or platform owner.

**D5. Cleanup is a request that the manager decides.** The owner proposes a shorter retention; the manager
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

**D9. Accessibility is tested in the browser.** Every status has an icon and a word, never colour
alone; every input has a label. Browser tests run axe on every page in light and dark mode, which
caught low-contrast badges and unlabelled links during the build. Trade-off: badge colours are
more muted than a designer might first pick.

**D10. Unknown addresses return a real 404.** An unknown dataset, team or person id returns HTTP 404,
not a page that says "not found" with a 200. Each detail page's loader looks the id up and throws
`notFound()`, and the same lookup names the browser tab. Trade-off: the id is checked twice (in
the loader and the page), which is cheap at this size.

**D11. The queue exports as CSV, safely.** Finance teams live in spreadsheets, so the approvals
queue downloads the rows on screen as CSV. Text that starts with `=`, `+`, `-` or `@` gets a `'`
in front so a spreadsheet shows it instead of running it as a formula. Trade-off: that rare cell
shows a leading apostrophe.

**D12. A first visit gets a guide, built from the rules.** The overview opens with three things to
try. Its links point at the team furthest over budget and a person whose review is overdue, worked
out by the same rules as the rest of the app, so the guide can't go stale if the data changes.
Trade-off: it reappears in each new tab, like every other demo change.

**D13. Move cold data before deleting it.** Data nobody has read for 90 days can move to
Infrequent Access, and after 180 days to Glacier Instant Retrieval. Moving can be undone and
deleting can't, so it's the first cleanup to suggest. Savings use S3 list prices per GB-month
(Standard $0.023, Infrequent Access $0.0125, Glacier Instant Retrieval $0.004, us-east-1), and a
dataset's spend is split across its partition-age bins by size. Trade-off: retrieval fees and
minimum storage days are left out, so the estimate is too high for data that is still read now and
then; the page says so.

**D14. Unowned storage counts.** Prefixes nobody has claimed are on the bill, so they're in the
org total, but they belong to no team, so no team budget hides them. The overview shows the share
of spend with an owner, and the Unowned page lists each prefix with the clue to its owner and a
Claim button. Trade-off: the headline number went up by $32,000 a month compared with v1.0, because v1.0
left unowned storage out.

**D15. The "why spend changed" walk has to add up.** Every dataset carries last month's spend, and the
data won't load unless those add up to last month's bill to the dollar. The overview then walks
from last month to this month in four steps (new datasets, growth, reductions, unowned) and names
the biggest movers with a reason, such as an approved cleanup. Trade-off: one month of history per
dataset; a real version would keep a longer series.

**D16. Spikes use a growth share and a dollar floor.** A spike is growth of 25% or more
_and_ at least $2,000 in a month, both policy values. With one month of history, a standard
deviation would be made up; two plain lines are honest and easy to explain. Trade-off: it misses
slow drifts, which the forecast checks catch instead.

**D17. Approvals have a chain and an audit trail.** The owner's manager signs every cleanup. The
senior manager signs too when the request deletes data or saves $5,000 a month or more (policy).
Rejecting needs a reason. Each signature is stored with role, name, date and comment, shown as a
timeline and exported in the CSV. A pending request follows today's policy; a decided one keeps
the signatures it got, so changing the policy never rewrites history. Trade-off: in the demo the
person clicking signs as whoever's turn it is; real roles are on the roadmap (M4).

**D18. Group-by instead of more charts.** One panel answers "where does the money go?" by team,
environment, dataset type or storage class, with the change since last month. Trade-off: no
per-group history line, because there's only one month to compare with.

**D19. The interface looks like a working tool.** The first version used the house landing-page
style: rounded, shadowed cards for everything, uppercase labels over every heading, pill buttons,
a default green, the system font and placeholder names like "Jane Doe". It read as generated. Now:
IBM Plex Sans and Plex Mono (open licence, figures that line up in tables), flat panels with thin
rules on a cool grey canvas, one petrol-blue accent, app-sized headings, and the four headline
numbers in one ruled strip. People have realistic names and AI-generated headshots, so no real
person is cast as a fictional employee; each team has a two-letter key in its own colour, like a
project key in an issue tracker. The app has its own logo; AWS's unaltered S3 icon appears only
beside the words "Amazon S3", to name the data source. Trade-off: it departs from the house style
other projects share.

**D20. The logo sets the palette.** The app's logo is an iceberg generated on a local image model:
most stored data is cold, below the waterline, and Glacier is one of the storage classes. Its
colours run the interface. The navy sky is the header, the cyan waterline marks the active tab, and
ocean blue is the accent. The three water bands are the storage classes, warm to cold (Standard,
Infrequent Access, Glacier), so the "Data by last read" chart and every storage-class list show
where the policy puts data of each age, instead of painting the oldest bar red. Trade-off: the oldest
bar no longer shouts "delete me"; the panel's heading says it in words instead.

**D21. TanStack Form around the zod schemas.** Every input was already checked with zod; each form
kept its own text, error and "sent" state by hand. TanStack Form now holds that state, runs the
same zod schemas (typed text in, a checked number out) as you type or when you submit, and
reports errors through one shared field-error component. Inputs that apply as you type (budgets,
policy rules) apply from a listener only once the value is valid. The rules can still refuse a
valid number (retention not shorter than today, Glacier before Infrequent Access); that message
shows in the same place. Trade-off: one more library (MIT, about 13 kB gzipped) for five small forms.

**D22. Say "proof of concept" on every page.** Realistic names, photos and a logo make the demo
look real, so the bar under the header now leads with "Proof of concept" and "Synthetic data … Not
connected to AWS", and a footer on every page says the company, people, photos, datasets and
dollars are all made up, with the AWS trademark note. A browser test checks both stay there.

**D23. Owners come from the catalog, not from the bill.** The Cost and Usage Report says which
bucket or prefix was charged, not who owns it. Tags could say, but they drift, go missing and get
spelled three ways. The import reads the bill with S3 split cost allocation turned on (one set of
lines per prefix, named by the prefix's ARN) and charges each line to the catalogued dataset whose
path holds it; the longest catalogued path wins. Storage Lens sets each dataset's size and storage
class, which drive the tiering flags. It has no "last read" date (checked in AWS's metrics
glossary), so that stays in the catalog. Every line ends up charged, left out on purpose (tax,
credits, other services) or rejected with a reason, counted in whole cents so the bill reconciles
exactly. Trade-off: a prefix nobody catalogued can't be charged to anyone until someone adds it;
that's what the rejected-lines report is for.

**D24. Demonstrate the import with mock files a visitor can read.** A public demo shouldn't take
other people's billing files, so the Import page uses two mock exports in AWS's column format,
generated from the demo company (`bun run samples`), with a few deliberate problems: a bucket-root
line AWS couldn't tie to a prefix, a prefix nobody catalogued, a cost that isn't a number, an empty
size. Visitors can open or download both files, run the import and see every team match the rest
of the app. A test fails if the files on disk drift from the seed. Column names were checked
against AWS's docs; the S3 usage-type strings and Storage Lens storage-class spellings weren't
spelled out there, so the mock uses S3's API names. Trade-off: it proves the logic, not that a
real export parses first time; importing your own file is the next step.

**D25. The iceberg becomes a mascot, one of a family.** The four pinned demos now share a style of
logo: a small friendly character each, made on the same local image model and kept as generated.
Here the flat iceberg tile became a little iceberg on a wave, still the idea in D20 (cold data below
the waterline), so the palette and the header stay as they are. On the navy header it sits on a white
tile, because its outline is navy too. Trade-off: the mark no longer matches the header's colours
exactly; it matches its siblings instead.
