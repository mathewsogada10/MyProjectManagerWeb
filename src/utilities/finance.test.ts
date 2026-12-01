import { describe, expect, it, vi } from 'vitest';
import { initialFilters, lifecycle, matchesStatus, money, outsidePeriod, reportQuery, serviceAmount, today, validatePositive, validateRange } from './finance';
import { project } from '../test/fixtures';

describe('exact cash arithmetic', () => {
  it('rounds quantity × rate HALF_UP without binary floating point', () => {
    expect(serviceAmount('1.005', '1.00', 'USD')).toBe('1.01');
    expect(serviceAmount('0.1', '0.20', 'USD')).toBe('0.02');
    expect(serviceAmount('2.5', '1', 'JPY')).toBe('3');
    expect(serviceAmount('1.0005', '1.000', 'KWD')).toBe('1.001');
  });
  it('preserves all significant digits when formatting large amounts', () => {
    expect(money('999999999999999.99', 'KES')).toBe('KES 999,999,999,999,999.99');
    expect(money('-1234.50', 'USD')).toBe('USD -1,234.50');
  });
  it.each(['0', '-1', '1e3', 'NaN', '1.001', '1000000000000000.00'])('rejects invalid amount %s', value => {
    expect(() => validatePositive(value, 2)).toThrow();
  });
  it('rejects excessive quantity precision, overflow, and zero after rounding', () => {
    expect(() => serviceAmount('1.00001', '1.00', 'USD')).toThrow();
    expect(() => serviceAmount('999999999999999', '9999.99', 'USD')).toThrow(/exceeds/);
    expect(() => serviceAmount('0.0001', '0.01', 'USD')).toThrow(/greater than zero/);
  });
});

describe('workspace dates and combined report filters', () => {
  it('evaluates timezone boundaries instead of the browser local day', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-02-28T22:30:00Z'));
    expect(today('Africa/Nairobi')).toBe('2026-03-01');
    expect(initialFilters('Africa/Nairobi')).toMatchObject({ from: '2026-03-01', to: '2026-03-31', status: 'ALL', archive: 'ALL' });
    vi.useRealTimers();
  });
  it('includes exact start/end boundaries in active lifecycle and allows past project financial dates', () => {
    expect(lifecycle(project, '2025-12-31')).toBe('PLANNED');
    expect(lifecycle(project, '2026-01-01')).toBe('ACTIVE');
    expect(lifecycle(project, '2026-02-28')).toBe('ACTIVE');
    expect(lifecycle(project, '2026-03-01')).toBe('ENDED');
    expect(matchesStatus({ ...project, endDate: null }, 'ACTIVE', '2026-02-01')).toBe(true);
    expect(matchesStatus(project, 'ONGOING', '2026-02-01')).toBe(false);
    expect(outsidePeriod('2026-03-01', project)).toBe(true);
  });
  it('serializes every compound filter and preserves unbounded empty dates', () => {
    const filters = { ...initialFilters('UTC'), from: '', to: '', projectIds: ['one', 'two'], categoryId: 'three', search: 'a & b', status: 'ENDED' as const, type: 'EXPENSE' as const, archive: 'ARCHIVED' as const };
    const params = new URLSearchParams(reportQuery(filters));
    expect(params.has('from')).toBe(false);
    expect(Object.fromEntries(params)).toEqual({ projectIds: 'one,two', categoryId: 'three', search: 'a & b', status: 'ENDED', type: 'EXPENSE', archive: 'ARCHIVED' });
  });
  it('limits chart range to 1200 inclusive months and rejects reversed ranges', () => {
    const filters = { ...initialFilters('UTC'), from: '1900-01-01', to: '1999-12-31' };
    expect(validateRange(filters)).toBeNull();
    expect(validateRange({ ...filters, to: '2000-01-01' })).toMatch(/1,200/);
    expect(validateRange({ ...filters, from: '2001-01-01' })).toMatch(/on or before/);
  });
});
