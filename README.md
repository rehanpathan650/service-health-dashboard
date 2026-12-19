# Service Health Dashboard

**Know which service needs attention, what changed and what to check next, as soon as you open the page.**

[**Open the live demo**](https://service-health-dashboard-livid.vercel.app) and sign in with `admin` / `health-demo-2026`

Built for an operations lead who has a few minutes each morning. It cleans 30 days of usage data for 8 services, scores each service from 0 to 100, and explains the worst one in plain English.

## What it found

**`search` is failing, and traffic isn't the reason.** It scores 5 out of 100.

| Measure | 17 to 23 Oct | 24 to 30 Oct | Change |
| --- | --- | --- | --- |
| Error rate | 0.84% | 2.70% | 3.2× |
| p95 latency | 336 ms | 1,105 ms | 3.3× |
| Requests | 1,605,568 | 1,564,182 | −3% |

It has been worse than normal every day since 21 October, so the first thing to check is what was deployed or reconfigured around then. The other seven services are healthy.

## Features

- **One clear priority.** The service with the lowest score comes first, with the reasons and suggested checks.
- **Service pages** show what changed, why it matters and what makes up the score.
- **Comparison** of up to three services side by side.
- **Filters** by service, name and date. They're kept in the URL, so any view can be shared.
- **Data quality log** listing every correction made to the source file.
- **CSV export** of the cleaned data for the current filters.
- **Admin sign-in** protecting the dashboard and every data API.

## Run it locally

You need Node 20.9 or newer. There's no database to set up and no environment variables are needed.

```bash
git clone https://github.com/rehanpathan650/service-health-dashboard.git
cd service-health-dashboard
npm install
npm run dev
```

Open http://localhost:3000 and use the demo login above.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run lint` | Runs ESLint |
| `npm run build`, then `npm run start` | Builds and serves the production version |

## How it works

```mermaid
flowchart LR
  A[service-usage.json] --> B[Clean rows and log every change]
  B --> C[Score each service]
  C --> D[Explain the result]
  D --> E[Dashboard and service pages]
  D --> F[JSON APIs]
  B --> G[CSV export]
```

Scoring runs only on the server. The dashboard, service pages and health report share the same scoring code, so they can't disagree.

| Path | What's there |
| --- | --- |
| `lib/usage-data.ts` | Cleans the source file |
| `lib/health-analysis.ts` | Calculates the health score |
| `lib/insight.ts` | Writes the explanation and suggested checks |
| `lib/auth.ts`, `proxy.ts` | Sign-in, sessions and access checks |
| `app/` | Pages and thin API routes |
| `components/` | User interface |
| `tests/` | Cleaning, scoring, API and sign-in tests |

Built with Next.js 16, React 19, TypeScript in strict mode, Tailwind CSS 4, Recharts, Zod and Vitest.

## Health score

Every service starts at 100 and loses points when its latest 7 days are worse than the 7 before.

| Measure | +10% or less | +25% | Most it can cost |
| --- | --- | --- | --- |
| Error rate | 0 | 21 points | 50 points, at 3× |
| p95 latency | 0 | 21 points | 45 points, at 2× |
| Requests, up or down | 0 | 21 points | 25 points, at 50% |

**80 to 100** is Healthy, **60 to 79** is Watch and **below 60** is Critical.

Replayed day by day, the score flags `search` as Watch on 22 October and Critical by 24 October, with no false alarms on any service from 14 to 21 October.

## Key decisions

**Each service is compared with its own previous week.** `reports` normally takes about 950 ms, so a fixed limit would flag it every day. Whole weeks also cancel out the weekend dip in traffic.

**The overall score is the lowest one, not the average.** The average here is 88, which looks healthy while `search` is failing.

**Bad data is fixed only when the evidence is clear.** A row named `Payments-API` looks like a typo for `payments-api`, but it's really the missing day for `web-gateway`. Merging the two would have made `payments-api` look six times busier that day. Values that can't be recovered are left blank, never guessed. [DATA_NOTES.md](DATA_NOTES.md) has the evidence.

**There's no database.** The data is one fixed file of 241 rows and nothing needs saving, so a database would add work without adding anything useful.

## API

Every endpoint needs the admin session. Invalid parameters return `400` with the reason.

| Endpoint | Returns | Parameters |
| --- | --- | --- |
| `GET /api/health-report` | Scores, trends and suggested checks | `service`, `from`, `to`, `sort`, `order` |
| `GET /api/summary` | Everything the dashboard shows | `service`, `from`, `to`, `search` |
| `GET /api/usage` | Cleaned daily records | `service`, `from`, `to`, `search` |
| `GET /api/export` | The same records as CSV | `service`, `from`, `to`, `search` |

Example: `/api/health-report?sort=latency&order=asc`

## Sign-in and access

There's one account, the admin. `proxy.ts` turns signed-out visitors away, then every page and data API checks the session again, so a mistake in one layer doesn't expose data. Sessions are signed cookies that last 8 hours and can't be read by scripts.

**The demo login is public on purpose**, so anyone reviewing this can get in. It shows how access works; it doesn't keep the data private.

To make your own copy private, set these on the server. The demo login then stops working and disappears from the sign-in page.

| Variable | Value |
| --- | --- |
| `ADMIN_PASSWORD` | Your password |
| `AUTH_SECRET` | At least 32 random characters. Required with `ADMIN_PASSWORD` |
| `ADMIN_USERNAME` | Optional. Defaults to `admin` |

## Known limits

- **The score was tuned on one month with one incident.** It needs checking against more data.
- **It measures change, not level.** A problem that lasts more than two weeks starts to look normal.
- **It can't prove a cause.** The suggested checks are based only on which measures moved.
- **Weekly p95 is approximate.** It's a traffic-weighted average of daily values, because the file has no individual requests.
- **Sign-in is basic.** Failed attempts aren't rate limited, and signing out can't cancel a copied cookie before it expires.

## What I'd build next

1. **Agreed targets for each service**, such as 99.5% of requests succeeding, so long-running problems stay visible.
2. **Scheduled data loads and alerts**, so the team hears about a problem without opening the page.
3. **Deployments marked on the chart**, because "what did we ship that day?" is the first question this raises.
4. **Company sign-in (SSO) and roles**, so each team sees the services it owns.
