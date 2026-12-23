export const WALLET_STARTING_BALANCE_PAISE = 100_000_000; // ₹10,00,000.00
export const MAX_ALERT_OR_PRICE_PAISE = 10_000_000_000; // ₹10,00,00,000.00 (₹10 crore)
export const MAX_ORDER_QTY = 1_000_000;
export const MINUS_SIGN = "\u2212";

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const INR_INT_FORMATTER = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

const RUPEES_PATTERN = /^\d+(\.\d{1,2})?$/;
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;

function toSafeIntBigInt(value: number, label: string): bigint {
  if (!Number.isFinite(value) || !Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a finite safe integer`);
  }
  return BigInt(value);
}

/**
 * Exact BigInt division rounded half away from zero.
 * Properly handles negative numerators and denominators.
 */
export function roundDivHalfAway(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) {
    throw new RangeError("Division by zero in roundDivHalfAway");
  }

  let num = numerator;
  let den = denominator;
  if (den < 0n) {
    num = -num;
    den = -den;
  }

  const isNegative = num < 0n;
  const absNum = isNegative ? -num : num;
  const quotient = absNum / den;
  const remainder = absNum % den;
  const rounded = remainder * 2n >= den ? quotient + 1n : quotient;

  return isNegative ? -rounded : rounded;
}

/**
 * Calculates integer basis points (1% = 100 bps) using exact BigInt math.
 * Returns 0 when basePaise is 0.
 */
export function calcPercentBps(deltaPaise: number, basePaise: number): number {
  const base = Math.trunc(basePaise);
  if (base === 0) return 0;
  const delta = Math.trunc(deltaPaise);
  return Number(roundDivHalfAway(BigInt(delta) * 10000n, BigInt(base)));
}

/**
 * Computes proportional cost basis to remove on a partial sell using BigInt math
 * to guarantee zero overflow and zero floating-point drift.
 */
export function calcProportionalCostPaise(
  totalCostPaise: number,
  sellQty: number,
  totalQty: number
): number {
  if (totalQty <= 0) {
    throw new RangeError("totalQty must be positive");
  }
  if (sellQty <= 0) return 0;
  if (sellQty >= totalQty) return Math.trunc(totalCostPaise);

  const costBig = toSafeIntBigInt(totalCostPaise, "totalCostPaise");
  const sellBig = toSafeIntBigInt(sellQty, "sellQty");
  const totalBig = toSafeIntBigInt(totalQty, "totalQty");
  return Number(roundDivHalfAway(costBig * sellBig, totalBig));
}

/**
 * Computes average cost per share in integer paise using BigInt half-away rounding.
 */
export function calcAvgCostPaise(totalCostPaise: number, qty: number): number {
  const intQty = Math.trunc(qty);
  if (intQty <= 0) return 0;
  const costBig = toSafeIntBigInt(totalCostPaise, "totalCostPaise");
  return Number(roundDivHalfAway(costBig, BigInt(intQty)));
}

/**
 * Formats integer paise into Indian-grouped INR string without floating-point division.
 */
export function formatINR(
  paise: number,
  options?: { showSymbol?: boolean }
): string {
  const showSymbol = options?.showSymbol ?? true;
  const normalized = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const isNegative = normalized < 0;
  const absBig = BigInt(Math.abs(normalized));
  const rupees = absBig / 100n;
  const frac = absBig % 100n;
  const grouped = INR_INT_FORMATTER.format(Number(rupees));
  const fracStr = frac.toString().padStart(2, "0");
  const sign = isNegative ? MINUS_SIGN : "";
  const symbol = showSymbol ? "₹" : "";
  return `${sign}${symbol}${grouped}.${fracStr}`;
}

/**
 * Formats integer paise with explicit '+' for positive, Unicode minus '−' for negative,
 * and no sign for zero.
 */
export function formatSignedINR(paise: number): string {
  const normalized = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  if (normalized > 0) {
    return `+${formatINR(normalized)}`;
  }
  return formatINR(normalized);
}

/**
 * Formats integer basis points (100 bps = 1.00%) without floating-point division.
 */
export function formatPercentBps(
  bps: number,
  options?: { signed?: boolean }
): string {
  const signed = options?.signed ?? true;
  const normalized = Number.isFinite(bps) ? Math.trunc(bps) : 0;
  const absBig = BigInt(Math.abs(normalized));
  const whole = absBig / 100n;
  const frac = absBig % 100n;
  let prefix = "";
  if (normalized > 0 && signed) {
    prefix = "+";
  } else if (normalized < 0) {
    prefix = MINUS_SIGN;
  }
  return `${prefix}${whole.toString()}.${frac.toString().padStart(2, "0")}%`;
}

/**
 * Formats an integer share quantity with Indian digit grouping.
 */
export function formatCompactQty(qty: number): string {
  const normalized = Number.isFinite(qty) ? Math.trunc(qty) : 0;
  return INR_INT_FORMATTER.format(normalized);
}

/**
 * Converts integer paise to numeric rupees ONLY at charting library adapter boundaries.
 */
export function paiseToRupees(paise: number): number {
  return Math.trunc(paise) / 100;
}

/**
 * Strictly parses a rupee string (e.g. "1250", "1250.5", "1250.50") into integer paise.
 * Rejects empty strings, zero, negative values, scientific notation, commas, >2 decimals,
 * and values above ₹10 crore.
 */
export function parseRupeesToPaise(raw: string): ParseResult<number> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Enter a price in rupees." };
  }
  if (!RUPEES_PATTERN.test(trimmed)) {
    return {
      ok: false,
      error: "Enter a positive amount with up to 2 decimals (e.g. 2950.50).",
    };
  }

  const [wholePart, fracPart = ""] = trimmed.split(".");
  const fracPadded = fracPart.padEnd(2, "0");
  const paiseBig = BigInt(wholePart) * 100n + BigInt(fracPadded);

  if (paiseBig <= 0n) {
    return { ok: false, error: "Amount must be greater than ₹0.00." };
  }
  if (paiseBig > BigInt(MAX_ALERT_OR_PRICE_PAISE)) {
    return { ok: false, error: "Amount cannot exceed ₹10,00,00,000.00." };
  }

  return { ok: true, value: Number(paiseBig) };
}

/**
 * Strictly parses a positive integer share quantity string.
 * Rejects empty strings, zero, negative values, decimals, scientific notation, leading zeros,
 * and quantities above 1,000,000 shares.
 */
export function parsePositiveIntegerQty(raw: string): ParseResult<number> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Enter a share quantity." };
  }
  if (!POSITIVE_INT_PATTERN.test(trimmed)) {
    return {
      ok: false,
      error: "Quantity must be a positive whole number.",
    };
  }

  const qtyBig = BigInt(trimmed);
  if (qtyBig > BigInt(MAX_ORDER_QTY)) {
    return {
      ok: false,
      error: `Quantity cannot exceed ${formatCompactQty(MAX_ORDER_QTY)} shares.`,
    };
  }

  return { ok: true, value: Number(qtyBig) };
}
