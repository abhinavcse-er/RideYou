export const money = value => value == null ? 'Fare confirm hoga' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value));
export const formatDate = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'तारीख उपलब्ध नहीं'
    : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
};

export const toIndiaDateInput = value => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
};

export const indiaDateTimeToIso = (dateValue, timeValue) => {
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(dateValue || '');
  const time = /^([0-9]{2}):([0-9]{2})$/.exec(timeValue || '');
  if (!match || !time) return '';

  const [, yearText, monthText, dayText] = match;
  const [, hourText, minuteText] = time;
  const [year, month, day, hour, minute] = [yearText, monthText, dayText, hourText, minuteText].map(Number);
  const wallClock = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (
    wallClock.getUTCFullYear() !== year ||
    wallClock.getUTCMonth() !== month - 1 ||
    wallClock.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59
  ) return '';

  // RideYou operates in Bihar/India; convert the entered IST wall-clock to UTC.
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - 330 * 60 * 1000).toISOString();
};
export const initialBooking = { name: '', phone: '', password: '', pickup: '', destination: '', rideDate: '', rideTime: '', passengers: 1, tripType: 'local', note: '' };
