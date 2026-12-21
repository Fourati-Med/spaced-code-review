const HOPPER_TOLERANCE = 0.2;

export interface DriftGauge {
  readonly deviationRate: number;
  readonly conformity: "CONFORM" | "MINOR_DEVIATION" | "MAJOR_DEVIATION";
}

function decimal(value: number) {
  const [mantissa, exponent] = value.toExponential().split("e");
  const digits = mantissa!.replace(".", "");
  return { digits: BigInt(digits), scale: digits.length - 1 - Number(exponent) };
}

// Near 20%, subtract the decimal inputs at a common scale before division.
function boundaryRate(measuredValue: number, threshold: number): number {
  const measured = decimal(measuredValue);
  const limit = decimal(threshold);
  const scale = Math.max(measured.scale, limit.scale);
  const value = measured.digits * 10n ** BigInt(scale - measured.scale);
  const base = limit.digits * 10n ** BigInt(scale - limit.scale);
  return Math.abs(Number(value - base)) / Number(base);
}

export function driftGauge(measuredValue: number, threshold: number): DriftGauge {
  const rate = Math.abs(measuredValue - threshold) / threshold;
  if (!Number.isFinite(rate)) {
    throw new RangeError("Deviation exceeds the supported numeric range.");
  }

  const deviationRate = Math.abs(rate - HOPPER_TOLERANCE) <= Number.EPSILON * 2
    ? boundaryRate(measuredValue, threshold)
    : rate;
  return Object.freeze({
    deviationRate,
    conformity: deviationRate <= HOPPER_TOLERANCE ? "MINOR_DEVIATION" : "MAJOR_DEVIATION",
  });
}
