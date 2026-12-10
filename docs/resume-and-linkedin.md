# Résumé and LinkedIn text

Every number below comes from this repository's tests and synthetic data. None are claims about a
real company's bill.

## Résumé bullet

**Short (one line):**

> Built an open-source S3 cost governance app (TypeScript, React, Cloudflare) that attributes
> storage spend to owners and teams, explains month-over-month change, finds storage-class and
> retention savings, and routes cleanups through a policy-driven approval chain with an audit
> trail. It imports AWS Cost and Usage Report and Storage Lens exports and reconciles them to the
> cent; 146 unit tests and 54 browser tests run in CI.

**Longer (projects section):**

> **S3 Cost Governance** (open source, TypeScript · React · TanStack Start · Cloudflare Workers)
> - Designed a spend-attribution model (dataset → owner → manager → org) where every total rolls
>   up from one source, with load-time validation of every ownership reference.
> - Encoded governance policy as tested rules that finance can edit on a page: budget variance,
>   over-allocation, spend spikes, 30-day review cadence with escalation, and one prioritized
>   next action per dataset with the reason behind it.
> - Added storage-class tiering (Standard → Infrequent Access → Glacier) priced from S3 list
>   prices, unowned-spend tracking with a claim flow, and a month-over-month spend walk that
>   reconciles to the dollar.
> - Built a two-step approval chain (manager, then senior manager for deletions and large
>   changes) with required rejection reasons and an exportable audit trail, across nine screens
>   tested end to end with Playwright and axe.
> - Built an import from AWS's own exports (Cost and Usage Report with S3 split cost allocation,
>   and Storage Lens) that charges every line to a catalogued owner or rejects it with a reason,
>   reconciling the bill to the cent; demonstrated with mock files visitors can open.

## LinkedIn "Featured" blurb

> **S3 Cost Governance**
> Storage spend often grows because no one person owns it. I built an app that attributes every dollar
> of S3 spend to an owner and a team, explains why the bill changed, shows who is over budget, and
> suggests one clear action per dataset with the reason, starting with moving cold data to cheaper
> storage. Cleanups go through an approval chain with an audit trail before anything changes, and
> the policy behind every flag is editable. It runs on synthetic data and is built with TypeScript, React and
> Cloudflare, with unit tests for the rules and browser tests for the workflows.
