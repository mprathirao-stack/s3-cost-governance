# M3: Import from AWS exports (demonstrated with mock files)

Goal: show how the app would load real AWS billing data, using mock export files that visitors
can open, read and download, and that the app imports to rebuild the same numbers.

Not now: uploading your own file, saving imports (M4, D1), real AWS accounts.

## How it works

- Two mock files in `public/sample/`, generated from the demo company (`bun run samples`) so the
  totals match the app; a test fails if they drift from the seed:
  - `cur-2026-07.csv`: a legacy Cost and Usage Report with S3 **split cost allocation** turned on,
    so each prefix is billed on its own lines (resource id = the prefix ARN, operation `S3Prefix`).
    A whole bucket (halden-scratch) is billed on ordinary bucket lines.
  - `storage-lens-2026-07.csv`: a Storage Lens metrics export (bytes and object count per prefix
    and storage class; an ACCOUNT roll-up row the import skips).
- Deliberate problems in each file: CUR has an "(unattributed)" bucket-root line, a prefix nobody
  catalogued, a cost that isn't a number, plus tax, a credit and an EC2 line that are left out on
  purpose. Storage Lens has an uncatalogued prefix and an empty value.
- **Who owns what comes from the app's catalog** (dataset path → person → team), not from tags:
  CUR only says which prefix was billed. The longest catalogued path that contains the billed
  path wins.
- Storage Lens sets each dataset's size and storage class (which drive the tiering flags). It has
  no "last accessed" date (checked in AWS's metrics glossary), so that stays in the catalog.
- Reconciliation: file total = attributed + left out (not S3 usage) + rejected, to the cent;
  bad-number rows are counted and listed with no amount.
- A new **Import** page: preview each mock file as a table, open/download it, run the import, see
  the reconciliation, spend by team compared with the app, and rejected rows with a CSV download.

Column names checked against AWS docs on 2026-12-06: CUR line item and split line item columns,
the S3 split cost allocation example, the Storage Lens export schema and metrics glossary.
Not confirmed there: the exact S3 storage usage type strings and Storage Lens storage class
spellings, so the mock uses S3's API names (STANDARD, STANDARD_IA, GLACIER_IR).

## Steps (each ends with `bun run check` green)

1. [x] Mock files: generator + `bun run samples` + tests (S3 usage adds up to the app's spend to
       the cent; files on disk equal the generator output).
2. [x] Read CSV + import CUR: parse quoted CSV, keep S3 usage, attribute each line to a dataset or
       reject it with a reason. Done when: tests cover the sample, each problem row and the
       reconciliation.
3. [x] Import Storage Lens: size and storage class per dataset. Done when: a test shows a
       dataset's tiering flag changes when its Storage Lens row changes, and the full import
       reproduces the app's numbers.
4. [x] Import page: file previews, links, "Run import", reconciliation, by-team table, rejected
       rows with a download. Done when: a browser test clicks through it and downloads the rejected rows.
5. [x] Docs: README section, decision log entry, roadmap (M3 done), screenshots; close #3–#5.

## Later

- Let visitors import their own export (in the browser only).
- CUR 2.0 (Data Exports) column names alongside the legacy CUR.
- Save imports month over month once D1 is in (M4).

## Status

Done 2026-12-06: 146 unit tests and 54 browser tests pass, `bun run check` is green; README,
decision log (D23–D24), roadmap, one-pager, résumé text and an import screenshot updated.
