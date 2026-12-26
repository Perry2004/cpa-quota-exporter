# cpa-quota-exporter

Prometheus quota exporter for [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI).

## Run

```sh
go build .
./cpa-quota-exporter \
  -listen 127.0.0.1:9108 \
  -cpa-url http://127.0.0.1:8317 \
  -management-key-file /var/lib/cliproxyapi/management-key
```

## Metrics

| Metric | Meaning |
| --- | --- |
| `llm_quota_fetch_success` | Latest account fetch succeeded: 1 or 0 |
| `llm_quota_remaining_ratio` | Remaining quota, 0–1 |
| `llm_quota_reset_timestamp_seconds` | Reset time in Unix seconds |
| `llm_quota_resets_available` | Available reset credits for Codex/Claude Code |
| `llm_quota_summary_value` | Credit/balance value with a `unit` label |

## Web Dashboard

The static React dashboard in `web/` renders the Prometheus metrics from `/metrics`.

```sh
pnpm --dir web install
METRICS_PROXY_TARGET=http://127.0.0.1:9108 pnpm --dir web dev
pnpm --dir web check    # TypeScript typecheck + Biome check (--error-on-warnings)
pnpm --dir web fix      # Biome auto-fix & format
pnpm --dir web build    # outputs web/dist/
```

Pass `METRICS_PROXY_TARGET` during local dev to proxy `/metrics` to a remote exporter (defaults to `http://127.0.0.1:9108`).
