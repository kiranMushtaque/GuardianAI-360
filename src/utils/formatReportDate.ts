export const formatReportDate = (value: string | Date, timeZone?: string): string => {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) {
      return "";
    }
  }

  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) {
    return typeof value === "string" ? value : "";
  }

  try {
    const requestedTimeZone = timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    let resolvedTimeZone = "UTC";
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: requestedTimeZone }).format(date);
      resolvedTimeZone = requestedTimeZone;
    } catch {
      resolvedTimeZone = "UTC";
    }
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: resolvedTimeZone,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? "";

    const utcSuffix = resolvedTimeZone === "UTC" ? " UTC" : "";
    return `${part("day")} ${part("month")} ${part("year")}, ${part("hour")}:${part("minute")} ${part("dayPeriod")}${utcSuffix}`;
  } catch {
    return typeof value === "string" ? value : "";
  }
};
