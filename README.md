# Service Health Dashboard

The page an operations lead opens first each morning. It turns 30 days of usage data for 8 services into one answer: which service needs attention, what changed, and what to check next.

On this dataset the answer is **search**, which scores 5 out of 100. Its error rate rose from 0.84% to 2.70% week on week and its latency more than tripled, while traffic stayed flat. It has been worse than normal every day since 21 October.

## Run it

You need Node 20.9 or newer.

```
npm run dev
```

Open http://localhost:3000 and sign in with the demo login, which is also shown on the sign-in page:

| Username | Password |
| --- | --- |
| `admin` | `health-demo-2026` |

On a fresh clone `npm run dev` installs dependencies first. No database or environment variables are needed.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run lint` | Runs ESLint |
| `npm run build`, then `npm run start` | Builds and serves the production version |

To deploy, import the repository into Vercel. No settings need changing.

## What to look at

1. **The insight card** names the service with the lowest health score and explains why.
2. **Error rate, p95 latency and requests**, each compared with the preceding period.
3. **The chart** colors flagged services and leaves the rest gray.
4. **The service table** starts with the lowest score. Click a column heading to sort, or a row for that service's page.
5. **Compare services** puts up to three side by side. It opens with the two lowest scores.
6. **Data quality** lists every correction made to the source file.
7. **Export CSV** downloads the cleaned rows for the filters and dates on screen.

Filters and compared services are kept in the URL, so any view can be shared.

## Sign-in and access

There is one account, the admin, and nothing except the sign-in page works without it.

- **Two checks.** `proxy.ts` turns signed-out visitors away from every address that isn't listed as public. Each page and data endpoint then checks the session again, so a mistake in one layer doesn't expose data.
- **Session.** Signing in sets a signed cookie that lasts 8 hours. Scripts can't read it, and changing it makes it invalid.
- **Signed out, or wrong role.** Pages send you to sign in and then back to where you were going. The API returns `401` when signed out and `403` for any role other than admin.

**The demo login is public on purpose**, so anyone reviewing this can get in. It shows how access works; it doesn't keep the data private. To make it private, set these on the server. The demo login then stops working and disappears from the sign-in page.

| Variable | Value |
| --- | --- |
| `ADMIN_PASSWORD` | Your password |
| `ADMIN_USERNAME` | Optional. Defaults to `admin` |
| `AUTH_SECRET` | At least 32 random characters. Required with `ADMIN_PASSWORD` |

**Limits.** Failed sign-ins aren't rate limited, and signing out clears the browser's cookie but can't cancel a copy of it before it expires. Both need shared storage.

## Health score

Every service starts at 100 and loses points for changes between its latest 7 days and the 7 days before.

| Measure | +10% or less | +25% | Critical on its own at | Most it can cost |
| --- | --- | --- | --- | --- |
| Error rate | 0 | 21 points | 2× (41 points) | 50 points, at 3× |
| p95 latency | 0 | 21 points | 1.5× (41 points) | 45 points, at 2× |
| Requests, up or down | 0 | 21 points | never | 25 points, at 50% |

Points between these steps are interpolated. The total is rounded and never goes below 0.

| Score | Status |
| --- | --- |
| 80 to 100 | Healthy |
| 60 to 79 | Watch |
| Below 60 | Critical |
| None | Not enough history: fewer than 14 days of data before the end date |

**Why these weights?**

- **Errors cost most** because they are failed work. Latency comes next because it often leads to errors.
- **Traffic can't make a service critical.** A change is worth a look, but it isn't a fault on its own.
- **One bad measure is enough.** 21 points just leaves Healthy and 41 just reaches Critical, so a serious problem isn't hidden by two good measures. Smaller problems add up.
- **Each service is compared with itself.** A fixed limit would flag `reports` every day, because it normally takes about 950 ms.
- **Seven-day windows** cancel out the weekend dip of roughly 40%.

**The overall score is the lowest service score, not the average.** Here the average would be 88, which is "healthy" while search is failing.

**Does it work?** Replayed day by day, search becomes Watch on 22 October and Critical by 24 October, with no false alarms on any service from 14 to 21 October. A test covers this.

### Limitations

- **The settings were chosen using this same data**, which contains one incident. They need checking against other months.
- **It measures change, not level.** A service that has always been bad scores 100. A problem that lasts more than two weeks becomes its own baseline and the score recovers, even if nothing was fixed. Agreed targets per service would solve both.
- **It can't tell you the cause.** The recommended checks are suggestions based on which measures moved.

The "worse since" date is the start of the current unbroken run of days at 1.25× normal or more, where normal is the median day before the two compared weeks.

## API

JSON endpoints return `{ data, meta }`. All of them need the admin session. All parameters are optional and checked with Zod.

| Endpoint | Returns | Default dates |
| --- | --- | --- |
| `GET /api/health-report` | Scores, trends, factors and suggested checks | Latest 7 days |
| `GET /api/summary` | Everything the dashboard shows | Latest 7 days |
| `GET /api/usage` | Cleaned daily records | All 30 days |
| `GET /api/export` | The same records as `/api/usage`, as CSV | All 30 days |

| Parameter | Value | Works on |
| --- | --- | --- |
| `service` | Exact service name | All |
| `from`, `to` | `YYYY-MM-DD`, inclusive | All |
| `search` | Part of a service name, up to 50 characters | All except `health-report` |
| `sort` | `risk` (default), `usage` or `latency` | `health-report` |
| `order` | `desc` (default) or `asc` | `health-report` |

Try these while signed in:

- http://localhost:3000/api/health-report
- http://localhost:3000/api/health-report?sort=latency&order=asc
- http://localhost:3000/api/health-report?service=search&to=2026-10-22
- http://localhost:3000/api/usage?service=search&from=2026-10-20&to=2026-10-30
- http://localhost:3000/api/export?search=api&from=2026-10-01&to=2026-10-07

**Health report fields**

- `usage`, `reliability`, `errorRate` and `latency` cover the requested dates. `reliability` is the percentage of requests that succeeded.
- `healthScore`, `trend` and `factors` always cover the 7 days up to the end date against the 7 before.
- `reliabilityChangePercent` is always small, because success rates sit near 100%. `errorRateChangePercent` shows the same change more clearly.
- With too little history, `healthScore` and the trend values are `null` and `status` is `insufficient_data`.
- `/api/summary` calls the critical band `attention`.

**Errors.** Requests without a session return `401`. Invalid parameters return `400` with a reason for each. The health report also returns `400` for dates outside the dataset, where the other endpoints return an empty result. Server faults return `500` with no internal detail.

```json
{ "error": { "code": "invalid_query", "message": "...", "details": ["from: must be on or before to"] } }
```

**Caching.** Responses are never stored, so a shared cache can't serve them to someone who is signed out.

**CSV safety.** Cells that start with `=`, `+`, `-`, `@`, a tab or a carriage return get a leading apostrophe, so a spreadsheet can't run them as formulas.

## Data quality

The file had five problems: a mislabelled row, a duplicate, a negative cost and two missing latency readings. The mislabelled one matters most. A row named `Payments-API` looks like a casing typo but is really `web-gateway`'s missing day.

Unusable values are left blank and kept out of averages, never estimated. [DATA_NOTES.md](DATA_NOTES.md) has the evidence, rules and assumptions.

## Architecture

```
data/service-usage.json   raw export, only ever read on the server
lib/usage-data.ts         cleans rows and logs each change
lib/usage-query.ts        validates URL params and filters records
lib/rollup.ts             calculates totals and averages
lib/health-analysis.ts    health score, status and factors (settings in health-rule.ts)
lib/health.ts             picks the two weeks to compare and dates the problem
lib/insight.ts            plain-English explanation and suggested checks
lib/summary.ts            combines the above for the dashboard
lib/health-report.ts      shapes the same results for /api/health-report
lib/csv.ts                safe CSV output
lib/api.ts                shared access check, validation and error handling
lib/auth.ts               login check, signed sessions and access rules
proxy.ts                  turns signed-out visitors away before any page loads
app/api/                  thin route handlers over lib/
components/               display only; scoring stays on the server
```

Every endpoint, the dashboard and the service pages use the same scoring code, so they can't disagree.

## Left out on purpose

**A database.** The data is one fixed file of 241 rows. Reading it once at startup is faster and simpler than running a database, and nothing needs saving: shared views live in the URL.

## What I would add for production

- **Scheduled ingestion** into a database, with the same cleaning rules and an alert when a load fails or looks wrong
- **SSO through OIDC** in place of the single login, then **role-based access** so teams see the services they own
- **Rate limiting on sign-in** and sessions that can be revoked
- **Alert thresholds per service and notifications**, built on agreed targets rather than only week-on-week change
- **Saved views** per person or team
- **Error tracking, logs and metrics** for the dashboard itself
- **Deploy markers on the chart**, since "what shipped that day?" is the first question the insight raises
- **Request-level latency or histograms**, so p95 over a week is a real p95
- **A stricter Content Security Policy.** It allows the inline scripts Next.js adds. Nonces would remove that
