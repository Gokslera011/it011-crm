# Monitoring stack

Zaključano: **DEC-09** (`docs/02-SYSTEM-ARCHITECTURE.md` §48, `docs/08-SECURITY-AND-OPERATIONS.md` §54).

## M0 (Phase 0)

| Komponenta | Uloga |
|---|---|
| Pino | structured JSON logging u API i Worker procesu |
| Prometheus | prikupljanje metrika |
| Grafana | dashboards |
| Alertmanager | alerting |
| Uptime Kuma | blackbox provera + SSL expiry |
| Docker log rotation | `json-file` driver sa `max-size` / `max-file` |

## Pre M9 / Email-to-Ticket

Loki + Promtail za centralizovane logove — **nije deo Phase 0.**

## Aplikacione metrike u M0

```text
it011_service_info{service,version,environment}
it011_dependency_up{dependency}
it011_http_requests_total{method,route,status}
it011_http_request_duration_seconds{method,route,status}
it011_worker_heartbeat_timestamp_seconds
```

Plus `prom-client` default process metrike sa prefiksom `it011_`.

## Šta NIJE u M0

Metrike i alerti za Graph ingestion, SLA worker, outbox i backup uvode se u
fazama koje te funkcionalnosti donose (M7, M9, i pre prvog go-live-a).

## Pristup

`/metrics` je namerno **izvan** `/api` prefiksa i Caddy ga ne rutira — dostupan je
samo unutar interne Docker mreže (`docs/08-SECURITY-AND-OPERATIONS.md` §3).
