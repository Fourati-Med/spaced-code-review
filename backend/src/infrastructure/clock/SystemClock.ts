import type { HourglassPort } from "../../domain/clock/HourglassPort";

export class SystemClock implements HourglassPort {
  today(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
