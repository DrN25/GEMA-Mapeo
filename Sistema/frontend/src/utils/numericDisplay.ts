/** Format for display only; retain imported raw values for backend validation. */
export function formatNumericDisplay(value: unknown, digits = 2): string {
  if (value === undefined || value === null) return '\u2014';
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toFixed(digits)
    : String(value);
}
