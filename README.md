# S3 Cost Governance

Storage cost governance: S3 spend by manager and team against budget, with stale-data flags and cleanup approvals. Synthetic data.

```bash
bun install
cp .dev.vars.example .dev.vars   # then fill it in
bun run dev                     # http://localhost:3000
bun run check
```

See `CLAUDE.md` for the layout, the rules and how to deploy.
