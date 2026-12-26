/** Clamp a number to the inclusive range [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  if (min > max) {
    throw new RangeError("min must be less than or equal to max");
  }

  return Math.min(max, Math.max(min, value));
}

/** Return the middle value, or the mean of the two middle values, in a copy of the input. */
export function median(values: readonly number[]): number {
  if (values.length === 0) {
    return Number.NaN;
  }

  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) {
    return sorted[middle];
  }

  return (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Calculate population standard deviation, or sample deviation when sample is true. */
export function stdev(values: readonly number[], sample = false): number {
  const divisor = values.length - (sample ? 1 : 0);
  if (divisor <= 0) {
    return Number.NaN;
  }

  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const squaredDifferences = values.reduce((sum, value) => {
    const difference = value - mean;
    return sum + difference * difference;
  }, 0);

  return Math.sqrt(squaredDifferences / divisor);
}

/** Return the latest exponential moving average, seeded with the first value. */
export function ema(values: readonly number[], period: number): number {
  if (!Number.isInteger(period) || period <= 0) {
    throw new RangeError("period must be a positive integer");
  }
  if (values.length === 0) {
    return Number.NaN;
  }

  const alpha = 2 / (period + 1);
  let average = values[0];

  for (let index = 1; index < values.length; index += 1) {
    average = alpha * values[index] + (1 - alpha) * average;
  }

  return average;
}

/** Return percentage change from the previous value; zero previous value yields NaN. */
export function pctChange(previous: number, current: number): number {
  if (previous === 0) {
    return Number.NaN;
  }

  return ((current - previous) / Math.abs(previous)) * 100;
}

/** Return the maximum peak-to-trough drawdown as a non-negative percentage. */
export function drawdown(values: readonly number[]): number {
  if (values.length === 0) {
    return Number.NaN;
  }

  let peak = values[0];
  let maximum = 0;

  for (const value of values) {
    if (value > peak) {
      peak = value;
    }
    if (peak > 0) {
      maximum = Math.max(maximum, ((peak - value) / peak) * 100);
    }
  }

  return maximum;
}

/** Return mean excess return divided by population deviation, without annualization. */
export function sharpeLike(
  returns: readonly number[],
  riskFreeRate = 0,
): number {
  if (returns.length === 0) {
    return Number.NaN;
  }

  const excessReturns = returns.map((value) => value - riskFreeRate);
  const deviation = stdev(excessReturns);
  if (deviation === 0 || Number.isNaN(deviation)) {
    return Number.NaN;
  }

  const mean = excessReturns.reduce((sum, value) => sum + value, 0)
    / excessReturns.length;
  return mean / deviation;
}

/**
 * Return the risk-sized unit quantity, limited by a notional equity fraction.
 * Prices must be positive; riskFraction and maxNotionalFraction are in [0, 1].
 */
export function positionCap(
  equity: number,
  riskFraction: number,
  entryPrice: number,
  stopPrice: number,
  maxNotionalFraction = 1,
): number {
  if (equity < 0) {
    throw new RangeError("equity must be non-negative");
  }
  if (riskFraction < 0 || riskFraction > 1) {
    throw new RangeError("riskFraction must be between 0 and 1");
  }
  if (maxNotionalFraction < 0 || maxNotionalFraction > 1) {
    throw new RangeError("maxNotionalFraction must be between 0 and 1");
  }
  if (entryPrice <= 0 || stopPrice <= 0) {
    throw new RangeError("entryPrice and stopPrice must be positive");
  }

  const riskPerUnit = Math.abs(entryPrice - stopPrice);
  if (riskPerUnit === 0) {
    return 0;
  }

  const riskSizedUnits = (equity * riskFraction) / riskPerUnit;
  const notionalSizedUnits = (equity * maxNotionalFraction) / entryPrice;
  return Math.min(riskSizedUnits, notionalSizedUnits);
}
