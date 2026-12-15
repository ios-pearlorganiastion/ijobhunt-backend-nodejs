const MS_PER_DAY = 1000 * 60 * 60 * 24;

function diffInDays(fromDate, toDate = new Date()) {
  const from = new Date(fromDate).getTime();
  const to = new Date(toDate).getTime();
  return Math.floor(Math.abs(to - from) / MS_PER_DAY);
}

/**
 * Mirrors Laravel's 30-day free trial and monthly payment check.
 */
function computePaymentStatus(user, now = new Date()) {
  if (!user) return 0;
  const createdDiff = diffInDays(user.created_at || now, now);
  if (createdDiff > 30) {
    if (user.payment_date) {
      return diffInDays(user.payment_date, now) > 30 ? 0 : 1;
    }
    return 0;
  }
  return 1;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Formats Date like PHP `d M Y h:i:sa` (e.g. `15 Dec 2026 02:05:09pm`).
 */
function formatDisplayDate(dateInput) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const day = pad2(d.getDate());
  const month = MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  let hours = d.getHours();
  const ampm = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12 || 12;
  return `${day} ${month} ${year} ${pad2(hours)}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}${ampm}`;
}

/**
 * Formats Date like PHP `Y-m-d H:i:s`.
 */
function formatSqlDateTime(dateInput) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

module.exports = {
  diffInDays,
  computePaymentStatus,
  formatDisplayDate,
  formatSqlDateTime,
};
