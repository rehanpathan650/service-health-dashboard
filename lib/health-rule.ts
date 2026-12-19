/**
 * The health score settings. A service starts at 100 and loses points for each measure
 * that moved the wrong way against its own previous week. It is compared with itself
 * because "normal" differs widely: reports always runs near 950 ms, web-gateway near 45 ms.
 * Seven-day windows hold one of each weekday, so the weekend dip cancels out.
 *
 * Kept apart from the calculation so the UI can quote the rule without bundling it.
 */
export const HEALTH_RULE = {
  windowDays: 7,

  /** Lowest score in each band. Anything below `watch` is critical. */
  bands: { healthy: 80, watch: 60 },

  /** Weekly changes up to 10% are ordinary noise and cost nothing. */
  ignoredChange: 0.1,

  /**
   * Points lost as [weekly change, points], joined by straight lines. The last entry is
   * the most a measure can cost. 21 points is just enough to leave "healthy" and 41 just
   * enough to become "critical", so one bad measure can set the status by itself.
   *
   * Errors weigh most because they are failed work. Traffic can never cost more than 25:
   * a traffic change is worth a look, but it is not a fault on its own.
   */
  deductions: {
    errorRate: [[0.1, 0], [0.25, 21], [1, 41], [2, 50]],
    p95: [[0.1, 0], [0.25, 21], [0.5, 41], [1, 45]],
    requests: [[0.1, 0], [0.25, 21], [0.5, 25]],
  },

  /** A single day counts as abnormal at 1.25x normal. Used to date when a problem began. */
  abnormalDayRatio: 1.25,
} as const;
