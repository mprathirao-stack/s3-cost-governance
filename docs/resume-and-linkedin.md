# Résumé and LinkedIn text

Every number below comes from this repository's tests and synthetic data. None are claims about a
real company's bill.

## Résumé bullet

**Short (one line):**

> Built an open-source S3 cost governance app (TypeScript, React, Cloudflare) that attributes
> storage spend to owners and teams, explains month-over-month change, finds storage-class and
> retention savings, and routes cleanups through a policy-driven approval chain with an audit
> trail; 105 unit tests and 47 browser tests in CI.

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
>   changes) with required rejection reasons and an exportable audit trail, across eight screens
>   tested end to end with Playwright and axe.

## LinkedIn "Featured" blurb

> **S3 Cost Governance: who owns the storage bill, and what to clean up next**
> Storage spend grows quietly because nobody owns it. I built an app that attributes every dollar
> of S3 spend to an owner and a team, explains why the bill changed, shows who is over budget, and
> suggests one clear action per dataset with the reason, starting with moving cold data to cheaper
> storage. Cleanups go through an approval chain with an audit trail before anything changes, and
> the policy behind every flag is editable. Synthetic data; TypeScript, React and Cloudflare, with
> automated tests for every rule.
