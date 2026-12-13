/**
 * UTC Date-Only Retention & Date Normalization Utilities
 *
 * Policy:
 * - All travelDate and bookingDate values are normalized to UTC midnight (00:00:00.000Z).
 * - Retention is 30 calendar days in UTC after the travel date.
 *   Example:
 *     Travel Date = 2025-12-01T00:00:00.000Z
 *     On 2025-12-31 (UTC): cutoff = 2025-12-31 - 30 days = 2025-12-01T00:00:00.000Z
 *     Since travelDate <= cutoff, the booking is eligible for permanent deletion on 2025-12-31 UTC.
 *     Travel Date = 2025-12-10 -> eligible on 2026-01-09 UTC.
 */

export function toUtcMidnight(input) {
  if (!input) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }

  const str = String(input).trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    const d = new Date(Date.UTC(year, month, day));
    if (
      d.getUTCFullYear() === year &&
      d.getUTCMonth() === month &&
      d.getUTCDate() === day
    ) {
      return d;
    }
    return null;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

export function getRetentionCutoffDate(referenceDate = new Date(), retentionDays = 30) {
  const todayUtc = toUtcMidnight(referenceDate);
  const cutoff = new Date(todayUtc.getTime());
  cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays);
  return cutoff;
}

export function addDaysUtc(date, days) {
  const base = toUtcMidnight(date);
  if (!base) return null;
  const result = new Date(base.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}
