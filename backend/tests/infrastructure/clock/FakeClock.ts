import type { HourglassPort } from "../../../src/domain/clock/HourglassPort";

export class FakeClock implements HourglassPort {
  constructor(public date: string) {}

  today(): string {
    return this.date;
  }
}
