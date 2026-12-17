// Money spent is stored and sent as whole cents, so totals are exact. US dollars.

const MAX_CENTS = 100_000_000; // $1,000,000, as the server allows

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const wholeDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/*
 * What she typed → cents. '' → null (nothing entered). Accepts "12", "12.5", "12.50", "$12.50",
 * ".99" and "1,234.56" (commas only as thousands separators). Anything else, more than two
 * decimal places, or over $1,000,000 → undefined.
 */
export function parseMoney(text) {
  const t = text.trim().replace(/^\$\s*/, '');
  if (!t) return null;
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{0,2})?$|^\.\d{1,2}$/.test(t)) return undefined;
  const [whole, frac = ''] = t.replace(/,/g, '').split('.');
  const cents = Number(whole || 0) * 100 + Number(frac.padEnd(2, '0'));
  return cents <= MAX_CENTS ? cents : undefined;
}

// 1250 → "$12.50"; null → "–".
export const formatMoney = (cents) => (cents == null ? '–' : dollars.format(cents / 100));

// For narrow cells: 1250 → "$13", 125000 → "$1.3k", 0 → "$0".
export function formatMoneyShort(cents) {
  if (cents == null) return '';
  const d = cents / 100;
  if (d >= 999.5) return `$${(d / 1000).toFixed(d >= 9999.5 ? 0 : 1).replace(/\.0$/, '')}k`;
  return wholeDollars.format(d);
}

// The number to put back in the box for a saved amount: 1250 → "12.50", 1200 → "12".
export const moneyInputText = (cents) =>
  cents == null ? '' : cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);
