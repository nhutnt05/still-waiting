import { describe, expect, test } from "vitest";
import { daysWaiting, isoToDayNumber, localIsoDate } from "../convex/lib/days";
import { buildFacts } from "../convex/lib/facts";
import { fixture } from "./fixtures";

const at = (iso: string) => Date.parse(iso);

describe("daysWaiting", () => {
  test("whole days in UTC", () => {
    expect(daysWaiting("2026-12-01", at("2026-12-25T12:00:00Z"))).toBe(24);
  });
  test("same day is 0", () => {
    expect(daysWaiting("2026-12-25", at("2026-12-25T23:59:00Z"))).toBe(0);
  });
  test("crosses a leap day", () => {
    expect(daysWaiting("2024-02-28", at("2024-03-01T00:00:00Z"))).toBe(2);
  });
  test("uses the shelter's time zone, not UTC", () => {
    // 03:00 UTC on Dec 25 is still Dec 24 in Los Angeles.
    const now = at("2026-12-25T03:00:00Z");
    expect(daysWaiting("2026-12-20", now, "UTC")).toBe(5);
    expect(daysWaiting("2026-12-20", now, "America/Los_Angeles")).toBe(4);
  });
  test("an invalid time zone falls back to UTC", () => {
    expect(daysWaiting("2026-12-20", at("2026-12-25T03:00:00Z"), "Mars/Base")).toBe(5);
  });
  test("missing, malformed or future dates give null, never a guess", () => {
    const now = at("2026-12-25T12:00:00Z");
    expect(daysWaiting(undefined, now)).toBeNull();
    expect(daysWaiting("", now)).toBeNull();
    expect(daysWaiting("12/01/2026", now)).toBeNull();
    expect(daysWaiting("2026-02-30", now)).toBeNull();
    expect(daysWaiting("2027-01-01", now)).toBeNull();
  });
  test("fixture: Brody has waited 1397 days on Dec 25 2026", () => {
    const { availableSince } = buildFacts(fixture("brody"));
    expect(availableSince).toBe("2023-02-27");
    expect(daysWaiting(availableSince, at("2026-12-25T12:00:00Z"), "America/Chicago")).toBe(1397);
  });
});

describe("helpers", () => {
  test("isoToDayNumber validates calendar dates", () => {
    expect(isoToDayNumber("1970-01-02")).toBe(1);
    expect(isoToDayNumber("2026-13-01")).toBeNull();
  });
  test("localIsoDate formats YYYY-MM-DD", () => {
    expect(localIsoDate(at("2026-12-25T12:00:00Z"), "Asia/Ho_Chi_Minh")).toBe("2026-12-25");
  });
});
