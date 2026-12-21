import { expect, it, vi } from "vitest";
import type { HourglassPort } from "../../../src/domain/clock/HourglassPort";
import { SystemClock } from "../../../src/infrastructure/clock/SystemClock";
import { FakeClock } from "./FakeClock";

it("returns the UTC calendar date across midnight", () => {
  vi.useFakeTimers();
  try {
    const clock: HourglassPort = new SystemClock();
    vi.setSystemTime(new Date("2026-01-01T00:30:00+01:00"));
    expect(clock.today()).toBe("2025-12-31");
  } finally {
    vi.useRealTimers();
  }
});

it("allows a caller to substitute a controllable clock", () => {
  const fake = new FakeClock("2026-02-28");
  const clock: HourglassPort = fake;
  expect(clock.today()).toBe("2026-02-28");
  fake.date = "2026-03-01";
  expect(clock.today()).toBe("2026-03-01");
});
