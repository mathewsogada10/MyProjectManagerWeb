import { useCallback, useEffect, useState } from 'react';
import { ArrowDownUp, BellRing, ChevronRight, FolderKanban, LayoutDashboard, Leaf, LogOut, Menu, RefreshCw, Settings2, ShieldCheck, Wallet, X } from 'lucide-react';
import type { EntryType, Filters, Session, Snapshot, Theme, Transaction, Report } from './models';
import { api, fetchSession } from './services/api';
import { useResource } from './hooks/useResource';
import { useTheme } from './hooks/useTheme';
import { initialFilters, reportQuery, today, validateRange } from './utilities/finance';
import { Auth } from './components/shared/Auth';
import { ErrorNotice, Loading } from './components/shared/UI';
import { ReportFilters } from './components/shared/ReportFilters';
import { Dashboard } from './components/dashboard/Dashboard';
import { Projects } from './components/projects/Projects';
import { Ledger } from './components/ledger/Ledger';
import { EntryForm } from './components/ledger/EntryForm';
import { Settings } from './components/settings/Settings';
import { Transfers } from './components/transfers/Transfers';

const navigation = [
  { id: 'dashboard', title: 'Overview', Icon: LayoutDashboard },
  { id: 'projects', title: 'Projects', Icon: FolderKanban },
  { id: 'ledger', title: 'Financial ledger', Icon: Wallet },
  { id: 'transfers', title: 'Data transfers', Icon: ArrowDownUp },
  { id: 'settings', title: 'Settings', Icon: Settings2 },
] as const;
type View = typeof navigation[number]['id'];

function WorkspaceShell({ snapshot, revision, changed, session, logout, refresh, refreshing, dataError, theme, setTheme }: {
  snapshot: Snapshot; revision: number; changed: () => void; session: Session; logout: () => Promise<void>;
  refresh: () => void; refreshing: boolean; dataError: string; theme: Theme; setTheme: (theme: Theme) => void;
}) {
  const [view, setView] = useState<View>('dashboard');
  const [mobile, setMobile] = useState(false);
  const [filters, setFilters] = useState<Filters>(() => initialFilters(snapshot.workspace.timezone));
  const [entry, setEntry] = useState<Transaction | EntryType | null>(null);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [error, setError] = useState('');
  const rangeError = validateRange(filters);
  const financial = view === 'dashboard' || view === 'ledger';
  const report = useResource<Report>(financial && !rangeError ? `/report?${reportQuery(filters)}` : null, revision);
  const current = navigation.find(item => item.id === view)!;
  async function signOut() {
    setLogoutBusy(true); setError('');
    try { await logout(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Sign out failed. Please try again.'); }
    finally { setLogoutBusy(false); }
  }
  return <div className="app-shell"><a className="skip-link" href="#main">Skip to content</a>{mobile && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobile(false)} />}<aside className={`sidebar ${mobile ? 'open' : ''}`} aria-label="Main navigation"><a className="brand" href="#main" onClick={() => { setView('dashboard'); setMobile(false); }}><span className="brand-mark"><Leaf size={24} /></span>fieldwork<span className="brand-dot">.</span></a><button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setMobile(false)}><X size={20} /></button><div className="workspace-chip"><span>{snapshot.workspace.name.slice(0, 1).toUpperCase()}</span><div><strong>{snapshot.workspace.name}</strong><small>YOUR WORKSPACE</small></div><ShieldCheck size={17} aria-label="Private workspace" /></div><div className="nav-label">WORKSPACE</div><nav>{navigation.map(({ id, title, Icon }) => <button key={id} className={view === id ? 'active' : ''} aria-current={view === id ? 'page' : undefined} onClick={() => { setView(id); setMobile(false); setError(''); }}><Icon size={20} aria-hidden="true" />{title}{view === id && <span className="nav-dot" />}</button>)}</nav><div className="sidebar-note"><span className="note-sprout" aria-hidden="true">✳</span><strong>A little progress,<br />every day.</strong><p>Good decisions start with a clear picture.</p></div><div className="owner"><span className="avatar">{(session.username ?? 'O').slice(0, 1).toUpperCase()}</span><div><strong>{session.username ?? 'Owner'}</strong><small>Workspace owner</small></div><button className="icon-button" aria-label="Sign out" disabled={logoutBusy} onClick={() => void signOut()}><LogOut size={18} /></button></div></aside><div className="workspace-content"><header className="topbar"><div className="breadcrumb"><button className="icon-button mobile-menu" aria-label="Open navigation" aria-expanded={mobile} onClick={() => setMobile(true)}><Menu size={21} /></button><span>Workspace</span><ChevronRight size={14} aria-hidden="true" /><strong>{current.title}</strong></div><div className="topbar-actions"><span className="today-pill">{today(snapshot.workspace.timezone)}</span><button className="icon-button" aria-label="Refresh all records" disabled={refreshing} onClick={refresh}><RefreshCw size={17} className={refreshing ? 'spin' : ''} /></button><span className="owner-pill"><ShieldCheck size={15} />Private workspace</span></div></header><main id="main" className="main-content" tabIndex={-1}><ErrorNotice message={error} /><ErrorNotice message={dataError} retry={refresh} />{refreshing && <div className="refresh-notice" role="status">Refreshing records…</div>}{financial && <><div className="page-kicker"><span><BellRing size={14} aria-hidden="true" />YOUR BUSINESS, AT A GLANCE</span><span>{snapshot.workspace.name}</span></div><ReportFilters filters={filters} change={setFilters} snapshot={snapshot} />{rangeError ? <ErrorNotice message={rangeError} /> : report.loading ? <Loading label="Bringing your financial picture together…" /> : report.error ? <ErrorNotice message={report.error} retry={report.reload} /> : report.data && (view === 'dashboard' ? <Dashboard report={report.data} snapshot={snapshot} filters={filters} add={setEntry} ledger={() => setView('ledger')} /> : <Ledger key={reportQuery(filters)} report={report.data} snapshot={snapshot} filters={filters} add={setEntry} edit={setEntry} changed={changed} />)}</>}{view === 'projects' && <Projects snapshot={snapshot} changed={changed} />}{view === 'settings' && <Settings snapshot={snapshot} changed={changed} theme={theme} setTheme={setTheme} />}{view === 'transfers' && <Transfers changed={timezone => { setFilters(initialFilters(timezone ?? snapshot.workspace.timezone)); changed(); }} />}<footer className="footer"><span><Leaf size={14} aria-hidden="true" />Made for the work that matters.</span><span>Fieldwork · {snapshot.workspace.currency} · {snapshot.workspace.timezone}</span></footer></main></div>{entry && <EntryForm snapshot={snapshot} entry={typeof entry === 'string' ? undefined : entry} initialType={typeof entry === 'string' ? entry : undefined} close={() => setEntry(null)} saved={changed} />}</div>;
}

function Workspace({ session, logout, theme, setTheme }: { session: Session; logout: () => Promise<void>; theme: Theme; setTheme: (theme: Theme) => void }) {
  const [revision, setRevision] = useState(0);
  const data = useResource<Snapshot>('/data', revision);
  const changed = () => setRevision(value => value + 1);
  if (!data.data) return <main className="startup"><div className="brand"><Leaf size={27} />fieldwork.</div>{data.loading ? <Loading /> : <ErrorNotice message={data.error} retry={data.reload} />}<button className="button" onClick={() => void logout().catch(() => data.reload())}>Sign out</button></main>;
  return <WorkspaceShell snapshot={data.data} revision={revision} changed={changed} session={session} logout={logout} refresh={changed} refreshing={data.loading} dataError={data.error} theme={theme} setTheme={setTheme} />;
}

export default function App() {
  const { theme, setTheme } = useTheme();
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState('');
  const loadSession = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { const next = await fetchSession(signal); if (!signal?.aborted) setSession(next); }
    catch (failure) { if (!signal?.aborted) setError(failure instanceof Error ? failure.message : 'Unable to load your session.'); }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void loadSession(controller.signal);
    const expired = () => { setSession(undefined); void loadSession(); };
    window.addEventListener('session-expired', expired);
    return () => { controller.abort(); window.removeEventListener('session-expired', expired); };
  }, [loadSession]);
  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    setSession(undefined);
    await loadSession();
  }
  if (!session) return <main className="startup"><div className="brand"><Leaf size={30} />fieldwork.</div>{error ? <ErrorNotice message={error} retry={() => void loadSession()} /> : <Loading label="Opening your workspace…" />}</main>;
  return session.authenticated ? <Workspace session={session} logout={logout} theme={theme} setTheme={setTheme} /> : <Auth session={session} authenticated={setSession} />;
}
