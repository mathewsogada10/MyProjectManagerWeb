import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { Month, Series } from '../../models';
import { MonthlyChart } from './MonthlyChart';

const series: Series[] = ['revenue', 'expenses', 'netProfit'];
const months: Month[] = [
  { month: '2026-01', revenue: '10000.00', expenses: '7000.00', netProfit: '3000.00' },
  { month: '2026-02', revenue: '0.00', expenses: '0.00', netProfit: '0.00' },
  { month: '2026-03', revenue: '4000.00', expenses: '5000.00', netProfit: '-1000.00' },
];

function points(name: string) {
  const line = screen.getByRole('group', { name: `${name} monthly line` }).querySelector('polyline');
  const coordinates = line?.getAttribute('points');
  if (!coordinates) throw new Error(`Missing monthly line for ${name}`);
  return coordinates.split(' ').map(point => point.split(',').map(Number));
}

it('draws all three monthly lines, including zero months and profit below the zero baseline', () => {
  const { rerender } = render(<MonthlyChart months={months} series={series} currency="KES" />);
  const revenue = points('Revenue'), expenses = points('Expenses'), profit = points('Net profit');
  expect(revenue).toHaveLength(3); expect(expenses).toHaveLength(3); expect(profit).toHaveLength(3);
  expect(revenue.map(([x]) => x)).toEqual(expenses.map(([x]) => x));
  expect(profit.map(([x]) => x)).toEqual(revenue.map(([x]) => x));
  const zero = profit[1][1];
  expect(revenue[1][1]).toBe(zero); expect(expenses[1][1]).toBe(zero);
  expect(profit[0][1]).toBeLessThan(zero); expect(profit[2][1]).toBeGreaterThan(zero);
  expect(screen.getByText('2026-03 Net profit: KES -1,000.00')).toBeInTheDocument();
  rerender(<MonthlyChart months={months} series={['revenue', 'expenses']} currency="KES" />);
  expect(screen.queryByRole('group', { name: 'Net profit monthly line' })).not.toBeInTheDocument();
  expect(points('Revenue')).toHaveLength(3); expect(points('Expenses')).toHaveLength(3);
});

it.each([1, 2])('keeps %i zero-activity months visible with finite coordinates and a single-month explanation', count => {
  const zeros = Array.from({ length: count }, (_, index) => ({ ...months[1], month: `2026-0${index + 1}` }));
  const { container } = render(<MonthlyChart months={zeros} series={series} currency="KES" />);
  for (const name of ['Revenue', 'Expenses', 'Net profit']) {
    expect(points(name)).toHaveLength(count);
    expect(points(name).flat().every(Number.isFinite)).toBe(true);
    expect(container.querySelectorAll(`[aria-label="${name} monthly line"] circle`)).toHaveLength(count);
  }
  expect(Boolean(screen.queryByText(/Only one month in this range/))).toBe(count === 1);
});
