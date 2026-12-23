const istTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const istDateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

export function formatISTTime(timestampMs: number): string {
  return `${istTimeFormatter.format(timestampMs)} IST`;
}

export function formatISTDateTime(timestampMs: number): string {
  return `${istDateTimeFormatter.format(timestampMs)} IST`;
}

export function formatISTFromUnixSec(unixSec: number): string {
  return istTimeFormatter.format(unixSec * 1000);
}
