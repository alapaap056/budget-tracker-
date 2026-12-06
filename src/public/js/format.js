const currency = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});

const escapeMap = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

// Format integer cents as Philippine pesos.
export function money(cents) {
  return currency.format(cents / 100);
}

// Format an ISO date for display.
export function isoDate(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// Get the current local time as HH:MM.
export function currentTime(now = new Date()) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

// Format an HH:MM time for display, or an em dash when missing.
export function timeLabel(value) {
  if (!value) {
    return '—';
  }
  const [hours, minutes] = String(value).split(':').map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
    return value;
  }
  const suffix = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

// Escape text before inserting it into HTML.
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => escapeMap[character]);
}

// Get the current local month as YYYY-MM.
export function currentMonth(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${now.getFullYear()}-${month}`;
}

// Shift a YYYY-MM month by a number of months.
export function shiftMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  const shifted = new Date(year, number - 1 + delta, 1);
  const shiftedMonth = String(shifted.getMonth() + 1).padStart(2, '0');
  return `${shifted.getFullYear()}-${shiftedMonth}`;
}

// Split YYYY-MM into API path segments.
export function splitMonth(month) {
  const [year, number] = month.split('-');
  return { year, month: String(Number(number)) };
}
