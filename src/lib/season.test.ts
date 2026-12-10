import { describe, expect, it } from "vitest";
import { isChristmasSeason, seasonInitScript } from "./season";

describe("Christmas season", () => {
  it("runs Dec 1 to Jan 6", () => {
    expect(isChristmasSeason(new Date(2026, 10, 30))).toBe(false);
    expect(isChristmasSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isChristmasSeason(new Date(2026, 11, 25))).toBe(true);
    expect(isChristmasSeason(new Date(2027, 0, 6, 23, 59))).toBe(true);
    expect(isChristmasSeason(new Date(2027, 0, 7))).toBe(false);
    expect(isChristmasSeason(new Date(2027, 6, 15))).toBe(false);
  });

  it("the head script agrees with isChristmasSeason", () => {
    for (const d of [
      new Date(2026, 10, 30),
      new Date(2026, 11, 1),
      new Date(2027, 0, 6),
      new Date(2027, 0, 7),
    ]) {
      const dataset: Record<string, string> = {};
      const RealDate = Date;
      const FakeDate = function () {
        return new RealDate(d);
      } as unknown as DateConstructor;
      new Function("document", "Date", "localStorage", seasonInitScript)(
        { documentElement: { dataset } },
        FakeDate,
        { getItem: () => null },
      );
      expect("xmas" in dataset).toBe(isChristmasSeason(d));
    }
  });
});
