/** Existing interface numeric preparation, shared by local QA and remote projection. */
export const pltUiNumber = (value: any): number | null => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (text === '' || text === '-1') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};
