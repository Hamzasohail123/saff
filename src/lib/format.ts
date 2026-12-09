/** 24-hour clock in the UK/EU/AU, 12-hour in North America. Always in the squad's timezone. */
export function formatTime(date: Date, tz: string, country: string) {
  const us = /united states|usa|canada/i.test(country);
  return new Intl.DateTimeFormat(us ? "en-US" : "en-GB", { hour: "numeric", minute: "2-digit", hour12: us, timeZone: tz }).format(date);
}
