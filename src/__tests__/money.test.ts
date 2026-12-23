import { describe, expect, it } from "vitest";
import {
  MINUS_SIGN,
  WALLET_STARTING_BALANCE_PAISE,
  calcAvgCostPaise,
  calcPercentBps,
  calcProportionalCostPaise,
  formatCompactQty,
  formatINR,
  formatPercentBps,
  formatSignedINR,
  paiseToRupees,
  parsePositiveIntegerQty,
  parseRupeesToPaise,
  roundDivHalfAway,
} from "@/lib/money";

describe("money utilities", () => {
  it("defines exact starting wallet balance of ₹10,00,000.00", () => {
    expect(WALLET_STARTING_BALANCE_PAISE).toBe(100_000_000);
    expect(formatINR(WALLET_STARTING_BALANCE_PAISE)).toBe("₹10,00,000.00");
  });

  it("rounds BigInt division half away from zero for positive and negative values", () => {
    expect(roundDivHalfAway(5n, 2n)).toBe(3n);
    expect(roundDivHalfAway(-5n, 2n)).toBe(-3n);
    expect(roundDivHalfAway(5n, -2n)).toBe(-3n);
    expect(roundDivHalfAway(-5n, -2n)).toBe(3n);
    expect(roundDivHalfAway(4n, 2n)).toBe(2n);
    expect(roundDivHalfAway(1n, 3n)).toBe(0n);
    expect(roundDivHalfAway(2n, 3n)).toBe(1n);
    expect(() => roundDivHalfAway(10n, 0n)).toThrow(RangeError);
  });

  it("avoids floating-point drift on 0.1 + 0.2 style sums in integer paise", () => {
    const tenPaise = 10;
    const twentyPaise = 20;
    expect(tenPaise + twentyPaise).toBe(30);
    expect(formatINR(tenPaise + twentyPaise)).toBe("₹0.30");
  });

  it("formats Indian digit grouping, Unicode minus, and optional symbol", () => {
    expect(formatINR(0)).toBe("₹0.00");
    expect(formatINR(-0)).toBe("₹0.00");
    expect(formatINR(123456789)).toBe("₹12,34,567.89");
    expect(formatINR(-1240)).toBe(`${MINUS_SIGN}₹12.40`);
    expect(formatINR(1240, { showSymbol: false })).toBe("12.40");
    expect(formatSignedINR(1240)).toBe("+₹12.40");
    expect(formatSignedINR(-815)).toBe(`${MINUS_SIGN}₹8.15`);
    expect(formatSignedINR(0)).toBe("₹0.00");
    expect(formatCompactQty(1234567)).toBe("12,34,567");
  });

  it("calculates and formats basis points with exact integer arithmetic", () => {
    expect(calcPercentBps(150, 29400)).toBe(51);
    expect(calcPercentBps(-100, 30000)).toBe(-33);
    expect(calcPercentBps(100, 0)).toBe(0);
    expect(formatPercentBps(51)).toBe("+0.51%");
    expect(formatPercentBps(-33)).toBe(`${MINUS_SIGN}0.33%`);
    expect(formatPercentBps(0)).toBe("0.00%");
    expect(formatPercentBps(51, { signed: false })).toBe("0.51%");
  });

  it("computes proportional cost and average cost without overflow or drift", () => {
    expect(calcProportionalCostPaise(1000, 1, 3)).toBe(333);
    expect(calcProportionalCostPaise(1000, 2, 3)).toBe(667);
    expect(calcProportionalCostPaise(1000, 3, 3)).toBe(1000);
    expect(calcProportionalCostPaise(1000, 0, 3)).toBe(0);
    expect(calcAvgCostPaise(1001, 2)).toBe(501);
    expect(calcAvgCostPaise(1000, 0)).toBe(0);
    expect(paiseToRupees(294850)).toBe(2948.5);
  });

  it("strictly parses rupee inputs and rejects malformed values", () => {
    expect(parseRupeesToPaise("2950")).toEqual({ ok: true, value: 295000 });
    expect(parseRupeesToPaise("2950.5")).toEqual({ ok: true, value: 295050 });
    expect(parseRupeesToPaise("  12.34  ")).toEqual({ ok: true, value: 1234 });
    expect(parseRupeesToPaise("0.01")).toEqual({ ok: true, value: 1 });

    expect(parseRupeesToPaise("").ok).toBe(false);
    expect(parseRupeesToPaise("0").ok).toBe(false);
    expect(parseRupeesToPaise("0.00").ok).toBe(false);
    expect(parseRupeesToPaise("-10").ok).toBe(false);
    expect(parseRupeesToPaise("1e2").ok).toBe(false);
    expect(parseRupeesToPaise("1,000").ok).toBe(false);
    expect(parseRupeesToPaise("10.123").ok).toBe(false);
    expect(parseRupeesToPaise("abc").ok).toBe(false);
    expect(parseRupeesToPaise("100000001").ok).toBe(false);
  });

  it("strictly parses positive integer quantities and rejects invalid inputs", () => {
    expect(parsePositiveIntegerQty("1")).toEqual({ ok: true, value: 1 });
    expect(parsePositiveIntegerQty("  250  ")).toEqual({ ok: true, value: 250 });

    expect(parsePositiveIntegerQty("").ok).toBe(false);
    expect(parsePositiveIntegerQty("0").ok).toBe(false);
    expect(parsePositiveIntegerQty("01").ok).toBe(false);
    expect(parsePositiveIntegerQty("-5").ok).toBe(false);
    expect(parsePositiveIntegerQty("1.5").ok).toBe(false);
    expect(parsePositiveIntegerQty("1e2").ok).toBe(false);
    expect(parsePositiveIntegerQty("1000001").ok).toBe(false);
    expect(parsePositiveIntegerQty("ten").ok).toBe(false);
  });
});
