export function generateId(prefix = 'ck') {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return 'PKR 0';
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `PKR ${num.toLocaleString('en-PK', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}

export function getDiscountedPrice(price, discountPercent = 0) {
  const p = Number(price || 0);
  const d = Number(discountPercent || 0);
  if (d <= 0) return p;
  return Math.round(p * (1 - d / 100));
}

export function formatDate(value) {
  if (!value) return '—';
  let dateObj;
  if (typeof value?.toDate === 'function') {
    dateObj = value.toDate();
  } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    dateObj = new Date(y, m - 1, d);
  } else {
    dateObj = new Date(value);
  }
  if (Number.isNaN(dateObj.getTime())) return String(value);
  return dateObj.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getDatesInRange(startISO, endISO) {
  if (!startISO || !endISO || endISO < startISO) return [];
  const dates = [];
  let cursor = startISO;
  let guard = 0;
  while (cursor <= endISO && guard < 62) {
    dates.push(cursor);
    cursor = addDaysISO(cursor, 1);
    guard += 1;
  }
  return dates;
}

export function diffDaysInclusive(startISO, endISO) {
  return getDatesInRange(startISO, endISO).length;
}

export function truncateText(str, maxLen = 80) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return `${str.slice(0, maxLen - 1)}…`;
}
