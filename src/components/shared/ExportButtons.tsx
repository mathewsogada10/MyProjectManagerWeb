import { useState } from 'react';
import { Download, FileSpreadsheet, LoaderCircle } from 'lucide-react';
import type { Filters, Series } from '../../models';
import { download } from '../../services/api';
import { reportQuery } from '../../utilities/finance';
import { ErrorNotice } from './UI';

export function ExportButtons({ filters, series = ['revenue', 'expenses', 'netProfit'] }: { filters: Filters; series?: Series[] }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  async function exportFile(format: 'xlsx' | 'pdf') {
    setBusy(format); setError('');
    try { await download(`/exports/${format}?${reportQuery(filters)}${format === 'pdf' ? `&series=${series.join(',')}` : ''}`, `fieldwork-report.${format}`); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Download failed.'); }
    finally { setBusy(''); }
  }
  return <div className="export-group"><div className="button-group"><button className="button" disabled={Boolean(busy)} onClick={() => void exportFile('xlsx')}>{busy === 'xlsx' ? <LoaderCircle className="spin" size={16} /> : <FileSpreadsheet size={16} />}Excel</button><button className="button" disabled={Boolean(busy) || !series.length} title={!series.length ? 'Select at least one chart series to export a PDF.' : 'Download filtered chart and monthly table'} onClick={() => void exportFile('pdf')}>{busy === 'pdf' ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}PDF report</button></div><ErrorNotice message={error} /></div>;
}
