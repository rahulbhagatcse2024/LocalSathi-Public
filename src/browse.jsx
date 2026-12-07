import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Bell, BriefcaseBusiness, Factory, MapPin, Search, SlidersHorizontal, Users } from 'lucide-react';
import { areas, jobTypes, localize, trades } from '../shared/catalog.js';
import { api, useResource } from './client.js';
import { CatalogOptions, ErrorMessage, Field, JobCard, PageTitle, ResourceState, Select, UpdateList, WorkerCard, useApp } from './ui.jsx';

function SearchBar({ workers = false, hero = false }) {
  const { t } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const submit = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const key of ['query', 'area']) {
      const value = String(data.get(key)).trim();
      value ? next.set(key, value) : next.delete(key);
    }
    if (hero) navigate({ pathname: '/jobs', search: next.toString() });
    else setParams(next);
  };
  return <form className={`search-panel ${hero ? 'hero-search' : ''}`} onSubmit={submit} key={`${params.get('query')}:${params.get('area')}`}>
    <label className="search-input"><Search size={21} aria-hidden="true" /><span className="sr-only">{t(workers ? 'workerSearch' : 'jobSearch')}</span><input name="query" defaultValue={params.get('query') || ''} maxLength={100} placeholder={t(workers ? 'workerSearch' : 'jobSearch')} /></label>
    <label className="search-area"><MapPin size={20} aria-hidden="true" /><span className="sr-only">{t('area')}</span><Select name="area" defaultValue={params.get('area') || ''}><option value="">{t('pithampurArea')}</option><CatalogOptions catalog={areas} /></Select></label>
    <button className="button primary search-button" type="submit">{t(workers ? 'searchWorkers' : 'search')}</button>
  </form>;
}

function FilterBar({ workers = false }) {
  const { t } = useApp();
  const [params, setParams] = useSearchParams();
  const rawExp = params.get('experience');
  const parsedExp = rawExp !== null && rawExp !== '' && /^\d+$/.test(rawExp) ? Math.min(60, Number(rawExp)) : null;
  const experienceOptions = [...new Set([0, 1, 2, 3, 4, 5, 8, 10, ...(parsedExp !== null ? [parsedExp] : [])])].sort((a, b) => a - b);
  const update = (event) => {
    const next = new URLSearchParams(params);
    const { name, value } = event.target;
    value ? next.set(name, value) : next.delete(name);
    next.delete('page');
    setParams(next);
  };
  return <div className={`filters${workers ? '' : ' job-filters'}`} role="group" aria-label={t('filtersLabel')}>
    {workers && <SlidersHorizontal className="filter-icon" size={18} aria-hidden="true" />}
    <label className="filter-field"><span className={workers ? 'sr-only' : ''}>{t('trade')}</span><Select name="trade" value={params.get('trade') || ''} onChange={update}><option value="">{t('allTrades')}</option><CatalogOptions catalog={trades} /></Select></label>
    {!workers && <label className="filter-field"><span>{t('jobType')}</span><Select name="type" value={params.get('type') || ''} onChange={update}><option value="">{t('allTypes')}</option><CatalogOptions catalog={jobTypes} /></Select></label>}
    <label className="filter-field"><span className={workers ? 'sr-only' : ''}>{t(workers ? 'minExperience' : 'experience')}</span><Select name="experience" value={parsedExp !== null ? String(parsedExp) : ''} onChange={update}>
      <option value="">{t(workers ? 'anyExperience' : 'maxExperience')}</option>
      {experienceOptions.map((years) => <option value={years} key={years}>{years === 0 ? t('fresher') : `${workers ? '' : `${t('upToYears')} `}${years}${workers ? '+' : ''} ${t(years === 1 ? 'year' : 'years')}`}</option>)}
    </Select></label>
    {[...params.keys()].some((key) => key !== 'page') && <button className="text-button" onClick={() => setParams({})}>{t('clear')}</button>}
  </div>;
}

function Pagination({ total, pageSize }) {
  const [params, setParams] = useSearchParams();
  const { t } = useApp();
  const page = Number(params.get('page') || 1);
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1 && page <= 1) return null;
  const go = (target) => {
    const next = new URLSearchParams(params);
    if (target > 1) next.set('page', target);
    else next.delete('page');
    setParams(next);
    document.getElementById('results')?.scrollIntoView({ block: 'start' });
  };
  return <div className="pagination"><button className="button outline" disabled={page <= 1} onClick={() => go(page - 1)}>{t('previous')}</button><span>{page} / {Math.max(pages, 1)}</span><button className="button outline" disabled={page >= pages} onClick={() => go(page + 1)}>{t('next')}</button></div>;
}

function Hero() {
  const { t, lang, user } = useApp();
  return <>
    <section className="hero" aria-labelledby="home-title">
      <img className="hero-photo" src="/workshop-hero.jpg" alt="" width="1800" height="1200" fetchPriority="high" />
      <div className="shell hero-layout">
        <div className="hero-content">
          <div className="hero-location"><MapPin size={17} aria-hidden="true" />{t('location')}</div>
          <h1 id="home-title">{t('heroTitle')}</h1>
        </div>
        <div className="hero-bottom">
          <div className="hero-copy">
            <p>{t('heroText')}</p>
            <Link className="hero-workers" to="/workers">{t('findWorkers')} <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
          <section className="landing-finder" aria-labelledby="local-job-search">
            <h2 id="local-job-search">{t('localSearchTitle')}</h2>
            <SearchBar hero />
            <div className="popular"><strong>{t('popular')}</strong>{['cnc', 'welding', 'fitter', 'lathe'].map((trade) => <Link key={trade} to={`/jobs?trade=${trade}`}>{localize(trades[trade], lang)}</Link>)}</div>
          </section>
        </div>
      </div>
    </section>
    {!user && <div className="shell landing-roles">
      <section className="landing-role">
        <span className="panel-icon"><BriefcaseBusiness size={21} aria-hidden="true" /></span>
        <div><h2>{t('landingWorkerTitle')}</h2><p>{t('landingWorkerText')}</p></div>
        <Link className="button outline" to="/register?role=worker">{t('joinWorker')}</Link>
      </section>
      <section className="landing-role">
        <span className="panel-icon"><Factory size={21} aria-hidden="true" /></span>
        <div><h2>{t('landingEmployerTitle')}</h2><p>{t('landingEmployerText')}</p></div>
        <Link className="button outline" to="/register?role=company">{t('joinCompany')}</Link>
      </section>
    </div>}
  </>;
}


function HiringAside() {
  const { t, user } = useApp();
  const updates = useResource('/updates');
  return <aside className="browse-aside">
    <section className="panel updates-panel">
      <div className="panel-heading"><span className="panel-icon"><Bell size={20} /></span><h2>{t('updates')}</h2></div>
      <p className="panel-text">{t('updatesText')}</p>
      <ResourceState resource={updates}><UpdateList items={updates.data?.items.slice(0, 3) || []} /></ResourceState>
      <Link className="panel-link" to="/updates">{t('viewAllUpdates')} <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </section>
    <section className="panel employer-panel">
      <span className="panel-icon"><Factory size={21} /></span><h2>{t('employerTitle')}</h2><p className="panel-text">{t('employerText')}</p>
      <Link className="button primary" to={user?.role === 'company' ? '/post-job' : '/register?role=company'}>{t(user?.role === 'company' ? 'postJob' : 'joinCompany')}</Link>
    </section>
  </aside>;
}

export function JobsPage({ home = false }) {
  const { t } = useApp();
  const [params] = useSearchParams();
  const jobs = useResource(`/jobs?${params}`);
  return <main className={home ? 'home-page' : 'shell main-shell'}>
    {home ? <Hero /> : <><PageTitle title={t('findJobs')} text={t('latestText')} /><SearchBar /></>}
    <div className="jobs-section">
      <div className={home ? 'shell browse-grid home-jobs' : 'browse-grid'} id="results">
        <section aria-label={home ? t('latest') : t('findJobs')}>
          {home && <div className="section-heading"><h2>{t('latest')}</h2><p>{t('latestText')}</p></div>}
          <FilterBar />
          <ResourceState resource={jobs}>
            <p className="results-note"><strong>{jobs.data?.total} {t(jobs.data?.total === 1 ? 'jobFound' : 'jobsFound')}</strong>{jobs.data?.items.some((job) => job.demo) && <span>{t('sampleJobs')}</span>}</p>
            {jobs.data?.items.length ? <div className="card-list">{jobs.data.items.map((job) => <JobCard key={job._id} job={job} />)}</div> : <div className="empty-state">{t('noJobs')}</div>}
            {jobs.data && <Pagination {...jobs.data} />}
          </ResourceState>
        </section>
        <HiringAside />
      </div>
    </div>
    {home && <section className="narrative-band">
      <div className="shell narrative-content">
        <h2>{t('localMissionTitle')}</h2>
        <div><p>{t('localMissionText')}</p><Link className="button outline" to="/about">{t('aboutSite')}</Link></div>
      </div>
    </section>}
  </main>;
}

function InviteForm({ worker, onClose }) {
  const { t, lang } = useApp();
  const dashboard = useResource('/dashboard');
  const [state, setState] = useState({ pending: false });
  const activeJobsForWorker = new Set(
    (dashboard.data?.items || [])
      .filter((item) => item.workerId === worker._id && !['declined', 'withdrawn'].includes(item.state))
      .map((item) => item.jobId),
  );
  const jobs = dashboard.data?.jobs.filter((job) => job.open && job.trade === worker.trade && job.experience <= worker.experience && !activeJobsForWorker.has(job._id)) || [];
  async function submit(event) {
    event.preventDefault();
    const job = new FormData(event.currentTarget).get('job');
    setState({ pending: true });
    try {
      await api(`/jobs/${job}/invite`, { method: 'POST', body: { workerId: worker._id } });
      setState({ success: true });
    } catch (error) { setState({ error }); }
  }
  return <section className="panel invite-panel" aria-label={t('invite')}>
    <div className="row-between"><h2>{t('invite')} · {worker.name}</h2><button onClick={onClose} className="text-button">{t('close')}</button></div>
    <ErrorMessage error={state.error} />
    {state.success ? <p role="status" className="form-success">{t('inviteSent')}</p> : <ResourceState resource={dashboard}>{jobs.length ? <form onSubmit={submit} className="invite-form"><Field label={t('chooseJob')}><Select name="job" required>{jobs.map((job) => <option key={job._id} value={job._id}>{localize(job.title, lang)}</option>)}</Select></Field><button className="button primary" disabled={state.pending}>{t('sendInvite')}</button></form> : <><p>{t('noInviteJobs')}</p><Link to="/post-job" className="button primary">{t('postJob')}</Link></>}</ResourceState>}
  </section>;
}

export function WorkersPage() {
  const { t, lang, user } = useApp();
  const [params, setParams] = useSearchParams();
  const [selection, select] = useState(null);
  const workers = useResource(`/workers?${params}`);
  const filterTrade = (trade) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (trade === next.get('trade')) next.delete('trade');
    else next.set('trade', trade);
    setParams(next);
  };
  return <main className="shell main-shell">
    <PageTitle title={t('workerDirectory')} text={t('directoryText')}>{!user && <Link to="/register?role=worker" className="button primary"><Users size={18} />{t('joinWorker')}</Link>}</PageTitle>
    <SearchBar workers />
    <div className="browse-grid" id="results">
      <section>
        {selection && <InviteForm key={selection._id} worker={selection} onClose={() => select(null)} />}
        <FilterBar workers />
        <ResourceState resource={workers}>
          <p className="results-note">{workers.data?.total} {t(workers.data?.total === 1 ? 'workerFound' : 'workersFound')}{workers.data?.items.some((worker) => worker.demo) && <span>{t('sampleWorkers')}</span>}</p>
          {workers.data?.items.length ? <div className="card-list">{workers.data.items.map((worker) => <WorkerCard key={worker._id} worker={worker} select={(target) => { select(target); document.getElementById('results')?.scrollIntoView({ block: 'start' }); }} />)}</div> : <div className="empty-state">{t('noWorkers')}</div>}
          {workers.data && <Pagination {...workers.data} />}
        </ResourceState>
      </section>
      <aside className="browse-aside"><section className="panel"><div className="panel-heading"><span className="panel-icon"><Users size={20} /></span><h2>{t('workersByTrade')}</h2></div>
        {workers.data?.trades.length ? <ul className="trade-counts">{workers.data.trades.map((item) => <li key={item._id}><button onClick={() => filterTrade(item._id)} aria-pressed={params.get('trade') === item._id}>{localize(trades[item._id], lang)} <strong>{item.total}</strong></button></li>)}</ul> : <p className="panel-text">{t('directoryEmpty')}</p>}
      </section></aside>
    </div>
  </main>;
}

export function UpdatesPage() {
  const { t } = useApp();
  const updates = useResource('/updates');
  return <main className="shell main-shell"><PageTitle title={t('updates')} text={t('updatesText')} /><section className="panel standalone-panel"><ResourceState resource={updates}><UpdateList items={updates.data?.items || []} /></ResourceState><Link className="button soft" to="/jobs"><BriefcaseBusiness size={17} />{t('findJobs')}</Link></section></main>;
}
