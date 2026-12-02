import { useEffect, useId, useState } from 'react';
import type { Month, Series } from '../../models';
import { seriesLabels } from '../../models';
import { money } from '../../utilities/finance';
import { Modal } from '../shared/UI';
import './MonthlyChart.css';

export function MonthlyChart({ months, series, currency }: { months: Month[]; series: Series[]; currency: string }) {
  const id = useId();
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  useEffect(() => { setSelectedMonth(null); }, [months, series, currency]);
  if (!series.length) return <div className="chart-empty" role="status">Choose one or more series above to explore your cash flow.</div>;
  if (!months.length) return <div className="chart-empty">No monthly data in this range.</div>;
  const width = Math.max(720, months.length * 74 + 110), height = 265;
  const left = 85, right = width - 25, top = 25, bottom = 220;
  // Number conversion is visualization-only; ledger calculations and displayed amounts remain exact decimal strings.
  const values = months.flatMap(month => series.map(key => Number(month[key])));
  const max = Math.max(0, ...values), min = Math.min(0, ...values);
  const span = max - min || 1;
  const upper = min + span;
  const y = (value: number) => bottom - ((value - min) / span) * (bottom - top);
  const step = (right - left) / months.length;
  const baseline = y(0);
  const axisFormat = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });
  const selected = months.find(month => month.month === selectedMonth);
  return <>
    <div className="chart-scroll">
      <svg className="monthly-chart" viewBox={`0 0 ${width} ${height}`} style={{ minWidth: width }} role="group" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
        <title id={`${id}-title`}>Monthly cash flow in {currency}</title>
        <desc id={`${id}-description`}>Line graph: {series.map(key => seriesLabels[key]).join(', ')} from {months[0].month} through {months[months.length - 1].month}. Revenue is solid, expenses dashed, and net profit dotted. Click or tap a point, or focus it and press Enter or Space, for exact monthly figures. Exact values are also in the monthly data table below.</desc>
        {[0, 0.25, 0.5, 0.75, 1].map(fraction => {
          const position = top + fraction * (bottom - top);
          return <g key={fraction}>
            <line x1={left} x2={right} y1={position} y2={position} className="chart-grid" />
            <text x={left - 10} y={position + 3} textAnchor="end" className="chart-label">{axisFormat.format(upper - fraction * span)}</text>
          </g>;
        })}
        <line x1={left} x2={left} y1={top} y2={bottom} className="chart-baseline" />
        <line x1={left} x2={right} y1={baseline} y2={baseline} className="chart-baseline" />
        {months.map((month, index) => <text key={month.month} x={left + step * (index + 0.5)} y={248} textAnchor="middle" className="chart-label">{new Intl.DateTimeFormat('en', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${month.month}-01T00:00:00Z`))}</text>)}
        {series.map(key => <g key={key} role="group" aria-label={`${seriesLabels[key]} monthly line`} className={`monthly-series-${key}`}>
          <polyline points={months.map((month, index) => `${left + step * (index + 0.5)},${y(Number(month[key]))}`).join(' ')} className={`monthly-line monthly-line-${key}`} />
          {months.map((month, index) => <g key={month.month} role="button" tabIndex={0}
            aria-label={`Show exact figures for ${month.month}: ${seriesLabels[key]} ${money(month[key], currency)}`}
            className="monthly-point-control" onClick={() => setSelectedMonth(month.month)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedMonth(month.month); }
            }}>
            <title>{month.month} {seriesLabels[key]}: {money(month[key], currency)}</title>
            <circle cx={left + step * (index + 0.5)} cy={y(Number(month[key]))} r={22} className="monthly-point-target" />
            <circle cx={left + step * (index + 0.5)} cy={y(Number(month[key]))} r={4} className="monthly-point" />
          </g>)}
        </g>)}
      </svg>
    </div>
    <p className="monthly-chart-hint">Click or tap a point for exact figures. Keyboard: focus a point and press Enter or Space.</p>
    {months.length === 1 && <p className="monthly-chart-hint">Only one month in this range. Change From and Through above to compare multiple months.</p>}
    {selected && <Modal title={`Monthly figures · ${new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${selected.month}-01T00:00:00Z`))}`} close={() => setSelectedMonth(null)}>
      <p className="monthly-point-context">Amounts reflect the current reporting period and filters. All visible series are included, even where points overlap.</p>
      <dl className="monthly-point-values">{series.map(key => <div key={key} className={`monthly-series-${key}`}>
        <dt>{seriesLabels[key]}</dt><dd>{money(selected[key], currency)}</dd>
      </div>)}</dl>
    </Modal>}
  </>;
}

export function MonthlyTable({ months, series, currency }: { months: Month[]; series: Series[]; currency: string }) {
  return <details className="monthly-details"><summary>Explore monthly data <span>{months.length} months · accessible table</span></summary><div className="table-scroll"><table><caption>Monthly cash flow ({currency}). Partial boundary months and zero months are included. Only selected chart series are shown.</caption><thead><tr><th scope="col">Month</th>{series.map(key => <th scope="col" className="numeric" key={key}>{seriesLabels[key]}</th>)}</tr></thead><tbody>{months.map(month => <tr key={month.month}><th scope="row">{month.month}</th>{series.map(key => <td className="numeric" key={key}>{money(month[key], currency)}</td>)}</tr>)}</tbody></table></div></details>;
}
