/** One hourly OHLC observation. Prices are expressed in the same unit. */
export interface HourlyBar {
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
}

/** Direction used when evaluating an hourly stop-loss bar. */
export type PositionSide = "long" | "short";

function validClose(close: number): boolean {
  return Number.isFinite(close) && close > 0;
}

function requirePositiveInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer`);
  }
}

/** Return close-to-close momentum over the requested number of hourly bars. */
export function momentumScore(
  bars: readonly HourlyBar[],
  lookback = 12,
): number {
  requirePositiveInteger(lookback, "lookback");
  if (bars.length <= lookback) return Number.NaN;

  const latest = bars[bars.length - 1].close;
  const earlier = bars[bars.length - 1 - lookback].close;
  if (!validClose(latest) || !validClose(earlier)) return Number.NaN;

  return latest / earlier - 1;
}

/** Return the latest close's fractional distance from its trailing EMA. */
export function trendScore(
  bars: readonly HourlyBar[],
  period = 12,
): number {
  requirePositiveInteger(period, "period");
  if (bars.length < period) return Number.NaN;

  const start = bars.length - period;
  let average = bars[start].close;
  if (!validClose(average)) return Number.NaN;

  const alpha = 2 / (period + 1);
  for (let index = start + 1; index < bars.length; index += 1) {
    const close = bars[index].close;
    if (!validClose(close)) return Number.NaN;
    average = alpha * close + (1 - alpha) * average;
  }

  const latest = bars[bars.length - 1].close;
  return latest / average - 1;
}

/** Reduce exposure as trailing close-to-close volatility rises. */
export function volatilityDamp(
  bars: readonly HourlyBar[],
  lookback = 24,
  sensitivity = 30,
): number {
  requirePositiveInteger(lookback, "lookback");
  if (!Number.isFinite(sensitivity) || sensitivity < 0) {
    throw new RangeError("sensitivity must be a finite non-negative number");
  }
  if (bars.length <= lookback) return Number.NaN;

  const returns: number[] = [];
  const start = bars.length - lookback;
  for (let index = start; index < bars.length; index += 1) {
    const previous = bars[index - 1].close;
    const current = bars[index].close;
    if (!validClose(previous) || !validClose(current)) return Number.NaN;
    returns.push(current / previous - 1);
  }

  const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
  const variance = returns.reduce((sum, value) => {
    const difference = value - mean;
    return sum + difference * difference;
  }, 0) / returns.length;
  return 1 / (1 + sensitivity * Math.sqrt(variance));
}

/** Return normalized geometric weights, with rank zero receiving the most. */
export function rankDecayWeights(
  rankCount: number,
  decay = 0.65,
): number[] {
  if (!Number.isInteger(rankCount) || rankCount < 0) {
    throw new RangeError("rankCount must be a non-negative integer");
  }
  if (!Number.isFinite(decay) || decay < 0 || decay > 1) {
    throw new RangeError("decay must be between 0 and 1");
  }
  if (rankCount === 0) return [];

  const weights = Array.from({ length: rankCount }, (_, rank) => decay ** rank);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

/** Map a basket momentum value linearly from risk-off to risk-on exposure. */
export function regimeExposure(
  basketMomentum: number,
  riskOffThreshold = -0.03,
  riskOnThreshold = 0.015,
  maxExposure = 1,
): number {
  if (!Number.isFinite(riskOffThreshold) || !Number.isFinite(riskOnThreshold)
    || riskOffThreshold >= riskOnThreshold) {
    throw new RangeError("thresholds must be finite and riskOffThreshold < riskOnThreshold");
  }
  if (!Number.isFinite(maxExposure) || maxExposure < 0 || maxExposure > 1) {
    throw new RangeError("maxExposure must be between 0 and 1");
  }
  if (!Number.isFinite(basketMomentum)) return Number.NaN;

  const progress = (basketMomentum - riskOffThreshold)
    / (riskOnThreshold - riskOffThreshold);
  return Math.min(1, Math.max(0, progress)) * maxExposure;
}

/** Check whether an hourly low or high has crossed a position's stop price. */
export function stopLossTriggered(
  bar: HourlyBar,
  stopPrice: number,
  side: PositionSide,
): boolean {
  if (!Number.isFinite(stopPrice) || stopPrice <= 0) {
    throw new RangeError("stopPrice must be a finite positive number");
  }
  if (side !== "long" && side !== "short") {
    throw new RangeError("side must be long or short");
  }
  if (!Number.isFinite(bar.low) || !Number.isFinite(bar.high) || bar.low > bar.high) {
    return false;
  }

  return side === "long" ? bar.low <= stopPrice : bar.high >= stopPrice;
}
