// Calendar dates are YYYY-MM-DD strings. Day boundaries are midnight UTC.
export interface HourglassPort {
  today(): string;
}
