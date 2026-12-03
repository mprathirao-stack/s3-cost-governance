# Résumé and LinkedIn text

Every number below comes from this repository's tests and synthetic data. None are claims about a
real company's bill.

## Résumé bullet

**Short (one line):**

> Built an open-source S3 cost governance app (TypeScript, React, Cloudflare) that attributes
> storage spend to owners and teams, flags over-budget teams and overdue reviews, and routes
> cleanup requests through manager approval; 59 unit tests and 21 browser tests in CI.

**Longer (projects section):**

> **S3 Cost Governance** (open source, TypeScript · React · TanStack Start · Cloudflare Workers)
> - Designed a spend-attribution model (dataset → owner → manager → org) where every total rolls
>   up from one source, with load-time validation of every ownership reference.
> - Encoded governance policy as tested rules: budget variance, over-allocation, 30-day review
>   cadence with escalation up the reporting chain, and one prioritized next action per dataset.
> - Built an approval workflow for retention changes with estimated savings, and six screens
>   for owners, managers and finance, tested end to end with Playwright and axe.

## LinkedIn "Featured" blurb

> **S3 Cost Governance: who owns the storage bill, and what to clean up next**
> Storage spend grows quietly because nobody owns it. I built an app that attributes every dollar
> of S3 spend to an owner and a team, shows who is over budget, suggests one clear action per
> dataset, and sends cleanups through manager approval before anything is deleted. Overdue reviews
> escalate up the reporting chain. Synthetic data; TypeScript, React and Cloudflare, with
> automated tests for every rule.
