const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Taipei",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 回傳台北時區的日期，格式為 YYYY-MM-DD */
export function toTaipeiDate(date: Date): string {
  return formatter.format(date);
}
