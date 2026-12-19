# Data notes

Source: `data/service-usage.json`, unchanged from the download. It has 241 rows covering 1 to 30 October 2026 for 8 services. After cleaning there are 240 records: exactly one per service per day.

The code is in [`lib/usage-data.ts`](lib/usage-data.ts). Every change it makes is logged, listed in the dashboard's Data quality drawer, and returned by the API: `meta.issues` in `/api/summary` and `/api/usage`, `meta.dataQualityNotes` in `/api/health-report`.

## Schema

| Field | Type | Meaning |
| --- | --- | --- |
| `date` | `YYYY-MM-DD` | Day |
| `service`, `region` | string | Each service runs in one region |
| `requests`, `errors` | integer | Daily counts |
| `p95_ms` | number or null | 95th percentile latency that day |
| `cost_usd` | number | Daily cost |

## Problems found

| Date | Service | Problem | What I did |
| --- | --- | --- | --- |
| 19 Oct | `Payments-API` | Wrong service name | Reassigned to `web-gateway` (see below) |
| 12 Oct | payments-api | The same row appears twice | Counted once |
| 9 Oct | search | Cost is negative | Set cost to missing; kept the rest of the row |
| 5 Oct | media-resize | `p95_ms` is null | Left missing |
| 15 Oct | auth-api | `p95_ms` is null | Left missing |
| 25 Oct | ledger | Row sits among the 26 Oct rows | Sorted; nothing lost, so not counted as a problem |

### The `Payments-API` row

It looks like a casing typo. It isn't:

- `payments-api` already has its own row for 19 October.
- `web-gateway` is the only service with no row that day.
- The row has 588,035 requests at 46 ms and $147.03. payments-api never exceeds 98,614 requests and never drops below 162 ms. All three values sit inside web-gateway's usual range.

Lowercasing the name and adding the rows together would have made payments-api look six times busier that day. Dropping the row would have made web-gateway's traffic look like it fell 16% one week and rose 21% the next.

The rule is general, not a special case for that date. A row whose name clashes with an existing one is reassigned only if exactly one service is missing that day, and the row fits that service's region and its observed range for requests, p95 and cost. Otherwise it is rejected.

## How missing values are treated

- **Latency:** left out of averages. The chart line breaks for that day instead of drawing a guess.
- **Cost:** left out of spend. Cost per 1,000 requests uses only the days that have a cost. The card and table say when a day is excluded.

I did not flip the negative cost to positive. The size is plausible, but it could also be a refund or a billing correction, and the data can't say which.

## Guards for problems not in this file

Rows with an impossible date, a wrong type, a negative count, or more errors than requests are rejected and logged by row number, without repeating the bad value. A casing variant on a day with no clash is simply normalized. None of these occur in the current file.

## Assumptions

- **"Now" is 30 October 2026**, the last day in the file, not today's date.
- **Weekends are quieter.** Traffic falls by roughly 40% on Saturdays and Sundays, so comparisons use whole weeks.
- **Average p95 is an approximation.** Daily p95 values can't be combined into a true p95 without the underlying requests. The app shows a request-weighted average of the daily values and labels it that way.
- **Error rate is total errors divided by total requests**, not an average of daily rates.
