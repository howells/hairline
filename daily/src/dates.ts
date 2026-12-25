// Editions are dated by the UTC day.
export const today = () => new Date().toISOString().slice(0, 10);

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    ...options,
  });

  return (date: string) => format.format(new Date(date));
};

/** Friday, December 25 */
export const dayName = formatter({
  day: "numeric",
  month: "long",
  weekday: "long",
});

/** Friday, December 25, 2026 */
export const fullDate = formatter({
  day: "numeric",
  month: "long",
  weekday: "long",
  year: "numeric",
});

/** Dec 25, 2026 */
export const shortDate = formatter({
  day: "numeric",
  month: "short",
  year: "numeric",
});
