import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, BriefcaseBusiness, ClipboardList, Factory, LayoutGrid, LogOut, Mail, MapPin, Plus, Search, Star, UserRound, UsersRound } from 'lucide-react';
import { areas, localize, statuses, trades } from '../shared/catalog.js';
import { CatalogField, WorkerFields, workerData } from './accounts.jsx';
import { api, useResource } from './client.js';
import { ErrorMessage, Field, PageTitle, RelativeTime, ResourceState, Select, useApp } from './ui.jsx';

const companyActions = {
  submitted: [['shortlisted', 'shortlist'], ['hired', 'hire'], ['declined', 'decline']],
  shortlisted: [['hired', 'hire'], ['declined', 'decline']],
  hired: [['completed', 'complete'], ['declined', 'cancelHire']],
};
const workerActions = {
  invited: [['submitted', 'accept'], ['declined', 'decline']],
  submitted: [['withdrawn', 'withdraw']],
};

const dashboardSections = {
  overview: ['dashboardOverview', LayoutGrid],
  jobs: ['yourJobs', BriefcaseBusiness],
  applications: ['applications', ClipboardList],
  invitations: ['invitations', Mail],
  completed: ['completedHires', Star],
  matches: ['dashboardMatches', Search],
  'worker-profile': ['myProfile', UserRound],
  'company-profile': ['companyProfile', Factory],
};

const workerMenu = ['overview', 'applications', 'invitations', 'matches', 'worker-profile'];
const employerMenu = ['overview', 'jobs', 'applications', 'invitations', 'completed', 'company-profile'];

function dashboardPath(section) {
  return section === 'overview' ? '/dashboard' : `/dashboard?view=${section}`;
}

function WorkerProfile() {
  const { t, user, updateUser } = useApp();
  const [state, setState] = useState({ pending: false });
  const profileKey = `${user._id}:${user.name}:${user.area}:${user.trade}:${user.experience}:${(user.skills || []).join(',')}:${user.available}:${user.phone || ''}`;
  async function save(event) {
    event.preventDefault();
    const data = workerData(new FormData(event.currentTarget));
    setState({ pending: true });
    try {
      const { user: updated } = await api('/auth/profile', { method: 'PATCH', body: data });
      updateUser(updated);
      setState({ success: true });
    } catch (error) { setState({ error }); }
  }
  return <section className="panel dashboard-panel"><h2>{t('myProfile')}</h2>
    <form key={profileKey} onSubmit={save} className="form-grid">
      <Field label={t('yourName')}><input name="name" defaultValue={user.name} required minLength={2} maxLength={100} /></Field>
      <CatalogField label={t('area')} name="area" catalog={areas} value={user.area} />
      <WorkerFields user={user} />
      <div className="wide"><ErrorMessage error={state.error} />{state.success && <p className="form-success" role="status">{t('profileSaved')}</p>}<button className="button primary" disabled={state.pending}>{t('saveProfile')}</button></div>
    </form>
  </section>;
}

function CompanyProfile({ onSaved }) {
  const { t, user, updateUser } = useApp();
  const [state, setState] = useState({ pending: false });
  const profileKey = `${user._id}:${user.name}:${user.area}:${user.phone || ''}`;
  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = {
      name: form.get('name'),
      area: form.get('area'),
      phone: String(form.get('phone') || '').trim(),
    };
    setState({ pending: true });
    try {
      const { user: updated } = await api('/auth/profile', { method: 'PATCH', body: data });
      updateUser(updated);
      onSaved?.();
      setState({ success: true });
    } catch (error) { setState({ error }); }
  }
  return <section className="panel dashboard-panel"><h2>{t('companyProfile')}</h2>
    <form key={profileKey} onSubmit={save} className="form-grid">
      <Field label={t('companyName')}><input name="name" defaultValue={user.name} required minLength={2} maxLength={100} /></Field>
      <CatalogField label={t('area')} name="area" catalog={areas} value={user.area} />
      <Field label={t('phone')} hint={t('phoneHint')} wide><input name="phone" type="tel" maxLength={20} defaultValue={user.phone || ''} /></Field>
      <div className="wide"><ErrorMessage error={state.error} />{state.success && <p className="form-success" role="status">{t('profileSaved')}</p>}<button className="button primary" disabled={state.pending}>{t('saveProfile')}</button></div>
    </form>
  </section>;
}

function JobPostings({ jobs, action, pending }) {
  const { t, lang } = useApp();
  return <section className="panel dashboard-panel"><h2>{t('yourJobs')}</h2>
    {jobs.length ? <div className="record-list">{jobs.map((job) => <article className="record" key={job._id}>
      <div className="row-between"><h3><Link to={`/jobs/${job._id}`}>{localize(job.title, lang)}</Link></h3><span className={`badge ${job.open ? 'status-open' : 'sample'}`}>{t(job.open ? 'open' : 'closed')}</span></div>
      <p>{localize(areas[job.area], lang)}</p>
      <button className="button outline" disabled={pending} onClick={() => action(`/jobs/${job._id}`, { open: !job.open }, 'PATCH', 'statusUpdated')}>{t(job.open ? 'closePosting' : 'reopen')}</button>
    </article>)}</div> : <p className="panel-text">{t('noOwnJobs')}</p>}
  </section>;
}

function ReviewForm({ item, action, pending }) {
  const { t } = useApp();
  return <form className="review-form" onSubmit={(event) => {
    event.preventDefault();
    action(`/applications/${item._id}/review`, Object.fromEntries(new FormData(event.currentTarget)), 'POST', 'reviewSaved');
  }}>
    <Field label={t('stars')}><Select name="stars" defaultValue="5">{[5, 4, 3, 2, 1].map((stars) => <option key={stars} value={stars}>{stars}</option>)}</Select></Field>
    <Field label={t('reviewComment')}><input name="comment" maxLength={500} /></Field>
    <button className="button soft" disabled={pending}>{t('rate')}</button>
  </form>;
}

function Applications({ items, view, employer, action, pending }) {
  const { t, lang } = useApp();
  const actions = employer ? companyActions : workerActions;
  const empty = { applications: 'noApplications', invitations: 'noInvitations', completed: 'noCompletedHires' };
  return <section className="panel dashboard-panel"><h2>{t(dashboardSections[view][0])}</h2>
    {items.length ? <div className="record-list">{items.map((item) => <article className="record" key={item._id}>
      <div className="row-between"><h3>{item.job ? <Link to={`/jobs/${item.jobId}`}>{localize(item.job.title, lang)}</Link> : t('jobMissing')}</h3><span className={`badge application-${item.state}`}>{localize(statuses[item.state], lang)}</span></div>
      <p>{item.person} · <RelativeTime date={item.updatedAt} /></p>
      {(item.contact || item.contactPhone) && (
        <div className="contact-links-row">
          {item.contact && <a className="back-link" href={`mailto:${item.contact}`}>{t('contact')} · {item.contact}</a>}
          {item.contactPhone && <a className="back-link" href={`tel:${item.contactPhone.replace(/[^\d+]/g, '')}`}>{t('call')} · {item.contactPhone}</a>}
        </div>
      )}
      <div className="button-row">{actions[item.state]?.map(([state, label]) => <button key={state} className="button outline" disabled={pending} onClick={() => action(`/applications/${item._id}`, { state }, 'PATCH', 'statusUpdated')}>{t(label)}</button>)}</div>
      {employer && item.state === 'completed' && !item.review && <ReviewForm item={item} action={action} pending={pending} />}
      {item.review && <div className="record-review"><Star size={16} fill="currentColor" /><strong>{item.review.stars} / 5</strong>{item.review.comment && <p>{item.review.comment}</p>}</div>}
    </article>)}</div> : <p className="panel-text">{t(empty[view])}</p>}
  </section>;
}

function DashboardMenu({ menu, view }) {
  const { t, lang, user } = useApp();
  const AccountIcon = user.role === 'company' ? Factory : UserRound;
  return <aside className="dashboard-sidebar">
    <div className="dashboard-account">
      <span className="dashboard-account-icon"><AccountIcon size={21} aria-hidden="true" /></span>
      <div><strong>{user.name}</strong><p><MapPin size={13} aria-hidden="true" />{localize(areas[user.area], lang)}</p></div>
    </div>
    <nav className="dashboard-nav" aria-label={t('dashboardMenu')}>
      {menu.map((section) => {
        const [label, Icon] = dashboardSections[section];
        return <Link key={section} to={dashboardPath(section)} aria-current={view === section ? 'page' : undefined}>
          <Icon size={18} aria-hidden="true" /><span>{t(label)}</span>
        </Link>;
      })}
      {user.role === 'company' && <Link className="dashboard-directory-link" to="/workers"><UsersRound size={18} aria-hidden="true" /><span>{t('findWorkers')}</span><ArrowRight size={15} aria-hidden="true" /></Link>}
    </nav>
  </aside>;
}

function DashboardOverview({ employer, records, workPath }) {
  const { t, lang } = useApp();
  const counts = employer ? [
    ['jobs', 'openPostings', records.jobs.filter((job) => job.open).length],
    ['applications', 'applications', records.applications.length],
    ['invitations', 'pendingInvitations', records.invitations.length],
    ['completed', 'completedHires', records.completed.length],
  ] : [
    ['applications', 'applications', records.applications.length],
    ['invitations', 'pendingInvitations', records.invitations.length],
    ['applications', 'hiredOrCompleted', records.completed.length + records.applications.filter((item) => item.state === 'hired').length],
  ];
  const number = new Intl.NumberFormat(lang);
  return <>
    <div className="dashboard-metrics">
      {counts.map(([section, label, count]) => {
        const [, Icon] = dashboardSections[section];
        return <Link className="dashboard-metric" key={label} to={dashboardPath(section)}>
          <span className="panel-icon"><Icon size={18} aria-hidden="true" /></span>
          <strong>{number.format(count)}</strong>
          <span>{t(label)}</span>
          <ArrowRight className="dashboard-metric-arrow" size={16} aria-hidden="true" />
        </Link>;
      })}
    </div>
    <section className="dashboard-next panel">
      <div><h2>{t(employer ? 'dashboardFindWorkers' : 'matchedJobs')}</h2><p>{t(employer ? 'dashboardFindWorkersText' : 'dashboardMatchesText')}</p></div>
      <Link className="button outline" to={workPath}>{employer ? <UsersRound size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}{t(employer ? 'findWorkers' : 'browseMatches')}</Link>
    </section>
  </>;
}

export function DashboardPage() {
  const { t, lang, user, updateUser, sessionLoading } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const resource = useResource(user ? '/dashboard' : null);
  const [state, setState] = useState({ pending: false });
  const employer = user?.role === 'company';
  async function action(path, body, method, message) {
    setState({ pending: true });
    try {
      await api(path, { method, body });
      resource.reload();
      setState({ message });
    } catch (error) { setState({ error }); }
  }
  async function signOut() {
    try {
      await api('/auth/logout', { method: 'POST' });
      updateUser(null);
      navigate('/', { replace: true });
    } catch (error) { setState({ error }); }
  }
  if (sessionLoading) return <main className="shell main-shell"><div role="status" className="empty-state">{t('loading')}</div></main>;
  if (!user) return <main className="shell main-shell"><PageTitle title={t('dashboard')} text={t('signInRequired')} /><Link className="button primary" to="/sign-in">{t('signIn')}</Link></main>;
  const menu = employer ? employerMenu : workerMenu;
  const requestedView = params.get('view');
  const view = menu.includes(requestedView) ? requestedView : 'overview';
  const profileView = employer ? 'company-profile' : 'worker-profile';
  const matchQuery = !employer && user.trade ? new URLSearchParams({ trade: user.trade, experience: user.experience ?? 0 }) : null;
  const workPath = employer ? '/workers' : matchQuery ? `/jobs?${matchQuery}` : '/jobs';
  const items = resource.data?.items || [];
  const records = {
    jobs: resource.data?.jobs || [],
    applications: items.filter((item) => item.state !== 'invited' && (!employer || item.state !== 'completed')),
    invitations: items.filter((item) => item.state === 'invited'),
    completed: items.filter((item) => item.state === 'completed'),
  };
  return <main className="shell main-shell dashboard-shell">
    <div className="dashboard-layout">
      <DashboardMenu menu={menu} view={view} />
      <div className="dashboard-content">
        <div className="dashboard-heading">
          <h1>{t(employer ? 'employerDashboard' : 'workerDashboard')}</h1>
          <div className="button-row">
            {employer && <Link to="/post-job" className="button primary"><Plus size={18} aria-hidden="true" />{t('postJob')}</Link>}
            <button className="button outline" type="button" onClick={signOut}><LogOut size={16} aria-hidden="true" />{t('signOut')}</button>
          </div>
        </div>
        <ErrorMessage error={state.error} />{state.message && <p className="form-success" role="status">{t(state.message)}</p>}
        <div hidden={view !== profileView}>
          {employer ? <CompanyProfile onSaved={resource.reload} /> : <WorkerProfile />}
        </div>
        {view === 'matches' && <section className="panel dashboard-panel dashboard-match"><h2>{t('matchedJobs')}</h2><p>{localize(trades[user.trade], lang)} · {t('dashboardMatchesText')}</p><Link className="button primary" to={workPath}>{t('browseMatches')} <ArrowRight size={17} aria-hidden="true" /></Link></section>}
        {view !== profileView && view !== 'matches' && <ResourceState resource={resource}>
          {view === 'overview' && <DashboardOverview employer={employer} records={records} workPath={workPath} />}
          {view === 'jobs' && <JobPostings jobs={records.jobs} action={action} pending={state.pending} />}
          {['applications', 'invitations', 'completed'].includes(view) && <Applications items={records[view]} view={view} employer={employer} action={action} pending={state.pending} />}
        </ResourceState>}
      </div>
    </div>
  </main>;
}
