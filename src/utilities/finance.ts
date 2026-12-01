import type { Filters, Project, Status } from '../models';

export function currencyDigits(currency: string): number {
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  if (digits > 4) throw new Error('Currencies with more than four decimal places are unsupported.');
  return digits;
}

export function scaled(value: string, digits = 4): bigint {
  if (!/^-?\d+(\.\d+)?$/.test(value)) throw new Error('Enter a plain decimal number.');
  const negative = value.startsWith('-');
  const [whole, fraction = ''] = value.replace('-', '').split('.');
  if (fraction.length > digits) throw new Error(`Use at most ${digits} decimal places.`);
  const result = BigInt(whole + fraction.padEnd(digits, '0'));
  return negative ? -result : result;
}

export function validatePositive(value: string, digits: number): void {
  const n = scaled(value, digits);
  if (n <= 0n) throw new Error('Amount, quantity, and rate must be greater than zero.');
  if (scaled(value, 4) > 9999999999999999999n) throw new Error('Value exceeds DECIMAL(19,4).');
}

export function decimal(value: bigint, digits: number): string {
  const negative = value < 0n;
  const raw = (negative ? -value : value).toString().padStart(digits + 1, '0');
  return `${negative ? '-' : ''}${digits ? `${raw.slice(0, -digits)}.${raw.slice(-digits)}` : raw}`;
}

export function serviceAmount(quantity: string, rate: string, currency: string): string {
  const digits = currencyDigits(currency);
  validatePositive(quantity, 4);
  validatePositive(rate, digits);
  const product = scaled(quantity, 4) * scaled(rate, digits);
  const rounded = (product + 5000n) / 10000n;
  const amount = decimal(rounded, digits);
  validatePositive(amount, digits);
  return amount;
}

export function money(value: string, currency: string): string {
  const digits = currencyDigits(currency);
  const exact = decimal(scaled(value, digits), digits);
  const [whole, fraction] = exact.split('.');
  return `${currency} ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${fraction === undefined ? '' : `.${fraction}`}`;
}

export function today(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (type: string) => parts.find(p => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function initialFilters(timezone: string): Filters {
  const date = today(timezone);
  const [year, month] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${date.slice(0, 7)}-01`, to: `${date.slice(0, 7)}-${last}`, projectIds: [], status: 'ALL', archive: 'ALL', categoryId: '', search: '', type: 'ALL' };
}

export function lifecycle(project: Project, date: string): Exclude<Status, 'ALL'> {
  if (date < project.startDate) return 'PLANNED';
  if (project.endDate && date > project.endDate) return 'ENDED';
  return project.endDate ? 'ACTIVE' : 'ONGOING';
}

export function matchesStatus(project: Project, status: Status, date: string): boolean {
  if (status === 'ALL') return true;
  const state = lifecycle(project, date) as Status;
  return status === 'ACTIVE' ? state === 'ACTIVE' || state === 'ONGOING' : state === status;
}

export function outsidePeriod(date: string, project: Project): boolean {
  return date < project.startDate || Boolean(project.endDate && date > project.endDate);
}

export function reportQuery(filters: Filters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    const string = Array.isArray(value) ? value.join(',') : value;
    if (string) params.set(key, string);
  }
  return params.toString();
}

export function validateRange(filters: Filters): string | null {
  if (filters.from && filters.to) {
    if (filters.from > filters.to) return 'The start date must be on or before the end date.';
    const [fy, fm] = filters.from.split('-').map(Number);
    const [ty, tm] = filters.to.split('-').map(Number);
    if ((ty - fy) * 12 + tm - fm + 1 > 1200) return 'Choose a range of at most 1,200 months.';
  }
  return null;
}
