export type ChartDomainItem = {
  values: Record<string, number | null>;
};

export function computeRealtimeChartYDomain(
  chartData: ChartDomainItem[],
  referenceValues: Array<number | null | undefined> = [],
): [number, number] {
  const dataValues: number[] = [];

  chartData.forEach((item) => {
    Object.values(item.values).forEach((value) => {
      if (typeof value === "number" && Number.isFinite(value)) {
        dataValues.push(value);
      }
    });
  });

  const finiteReferenceValues = referenceValues.filter(
    (value): value is number =>
      typeof value === "number" && Number.isFinite(value),
  );

  if (dataValues.length === 0 && finiteReferenceValues.length === 0) {
    return [0, 100];
  }

  if (dataValues.length === 0) {
    const referenceMax = Math.max(0, ...finiteReferenceValues);
    return [0, Math.ceil(referenceMax * 1.12 || 5)];
  }

  dataValues.sort((a, b) => a - b);
  const q1 = dataValues[Math.floor(dataValues.length * 0.25)];
  const q3 = dataValues[Math.floor(dataValues.length * 0.75)];
  const iqr = q3 - q1;
  const rawMin = dataValues[0];
  const rawMax = dataValues[dataValues.length - 1];
  const spread = rawMax - rawMin;
  const useIqr = iqr > 0 && spread / iqr > 3;

  let domainMin = rawMin;
  let domainMax = rawMax;

  if (useIqr) {
    domainMin = Math.max(rawMin, q1 - 1.5 * iqr);
    domainMax = Math.min(rawMax, q3 + 1.5 * iqr);

    const withinFence = dataValues.filter(
      (value) => value >= domainMin && value <= domainMax,
    );
    if (withinFence.length < dataValues.length * 0.8) {
      domainMin = rawMin;
      domainMax = rawMax;
    }
  }

  // Reference lines must always remain inside chart domain. Otherwise Recharts
  // clips JPH/TOP when a selected site has realization below its contract value.
  if (finiteReferenceValues.length > 0) {
    domainMax = Math.max(domainMax, ...finiteReferenceValues);
  }

  const padding = (domainMax - domainMin) * 0.12 || 5;
  return [0, Math.ceil(domainMax + padding)];
}
