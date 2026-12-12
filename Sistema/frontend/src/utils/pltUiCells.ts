/** Existing JS cell-key preparation; does not rewrite the displayed/source value. */
export function normalizePltCell(celda: string): string {
  if (!celda) return '';
  const raw = String(celda).trim().toUpperCase();
  const matches = raw.match(/[A-Z]+|[0-9]+/g);
  if (!matches) return raw;
  const normalizedSegments = matches.map(segment => {
    if (/^[0-9]+$/.test(segment)) {
      const parsed = parseInt(segment, 10);
      return isNaN(parsed) ? segment : String(parsed);
    }
    return segment;
  });
  let result = '';
  normalizedSegments.forEach((seg, idx) => {
    if (idx === 0) {
      result += seg;
    } else {
      const prev = normalizedSegments[idx - 1];
      const isCurrentNum = /^[0-9]+$/.test(seg);
      const isPrevNum = /^[0-9]+$/.test(prev);
      if ((isCurrentNum && isPrevNum) || (!isCurrentNum && isPrevNum)) {
        result += '-' + seg;
      } else {
        result += seg;
      }
    }
  });
  return result;
}

