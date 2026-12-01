import { cloneElement, isValidElement, useEffect, useId, useRef, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, LoaderCircle, X } from 'lucide-react';
import type { Totals } from '../../models';
import { money } from '../../utilities/finance';

export function ErrorNotice({ message, retry }: { message: string; retry?: () => void }) {
  if (!message) return null;
  return <div className="notice error" role="alert"><AlertCircle size={19} aria-hidden="true" /><div>{message}{retry && <button className="text-button" onClick={retry}>Try again</button>}</div></div>;
}
export function Loading({ label = 'Loading your records…' }: { label?: string }) {
  return <div className="loading" role="status"><LoaderCircle className="spin" size={24} aria-hidden="true" />{label}</div>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><div className="empty-icon" aria-hidden="true">↗</div><h3>{title}</h3>{children && <p>{children}</p>}</div>;
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const id = useId();
  const child = isValidElement<{ id?: string; 'aria-describedby'?: string }>(children) ? children : null;
  const controlId = child?.props.id ?? `${id}-control`;
  const hintId = `${id}-hint`;
  const control = child ? cloneElement(child, {
    id: controlId,
    ...(hint ? { 'aria-describedby': [child.props['aria-describedby'], hintId].filter(Boolean).join(' ') } : {}),
  }) : children;
  return <div className="field"><label htmlFor={controlId}><span>{label}</span></label>{control}{hint && <small id={hintId}>{hint}</small>}</div>;
}
export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const focusables = () => [...(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]') ?? [])];
    (focusables()[0] ?? ref.current)?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); }
      if (event.key === 'Tab') {
        const nodes = focusables();
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', keydown); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}><div className="modal-header"><h2 id={id}>{title}</h2><button className="icon-button" onClick={close} aria-label="Close dialog"><X size={20} /></button></div>{children}</div></div>;
}
export function Pagination({ count, page, setPage, size = 10 }: { count: number; page: number; setPage: (page: number) => void; size?: number }) {
  const pages = Math.max(1, Math.ceil(count / size));
  const safePage = Math.min(page, pages - 1);
  return <nav className="pagination" aria-label="Pagination"><span>{count ? `${safePage * size + 1}–${Math.min((safePage + 1) * size, count)}` : '0'} of {count} records</span><div><button className="icon-button" aria-label="Previous page" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}><ArrowLeft size={17} /></button><span>Page {safePage + 1} of {pages}</span><button className="icon-button" aria-label="Next page" disabled={safePage + 1 >= pages} onClick={() => setPage(safePage + 1)}><ArrowRight size={17} /></button></div></nav>;
}
export function Summary({ totals, currency, count }: { totals: Totals; currency: string; count?: number }) {
  return <div className="summary-grid">{([
    ['Revenue', totals.revenue, 'received', 'revenue'],
    ['Expenses', totals.expenses, 'paid out', 'expenses'],
    ['Net profit', totals.netProfit, 'revenue less expenses', 'profit'],
  ] as const).map(([label, amount, hint, className]) => <section key={label} className={`metric ${className}`} aria-label={label}><div className="metric-label">{label}<span aria-hidden="true">{className === 'expenses' ? '↗' : '↙'}</span></div><strong>{money(amount, currency)}</strong><small>{count === undefined ? hint : `${count.toLocaleString()} matching records · ${hint}`}</small></section>)}</div>;
}
export function SubmitButton({ busy, children = 'Save changes', disabled = false }: { busy: boolean; children?: ReactNode; disabled?: boolean }) {
  return <button className="button primary" type="submit" disabled={busy || disabled}>{busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}{busy ? 'Saving…' : children}</button>;
}
