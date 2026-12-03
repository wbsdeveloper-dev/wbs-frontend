import assert from "node:assert/strict";
import test from "node:test";
import { computeRealtimeChartYDomain } from "./realtime-chart-domain.ts";

test("keeps filtered JPH and TOP reference lines inside Y-axis domain", () => {
  const domain = computeRealtimeChartYDomain(
    [
      { values: { "EEES Sengkang": 38.01 } },
      { values: { "EEES Sengkang": 38.01 } },
    ],
    [75.15, 45.12],
  );

  assert.equal(domain[0], 0);
  assert.ok(domain[1] > 75.15);
});

test("ignores inactive or invalid reference values", () => {
  const domain = computeRealtimeChartYDomain(
    [{ values: { supplier: 20 } }, { values: { supplier: 30 } }],
    [null, undefined, Number.NaN],
  );

  assert.deepEqual(domain, [0, 32]);
});

test("keeps default domain when chart and references have no values", () => {
  assert.deepEqual(
    computeRealtimeChartYDomain([], [null, undefined]),
    [0, 100],
  );
});
