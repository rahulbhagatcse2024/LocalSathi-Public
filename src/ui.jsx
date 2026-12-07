import { createContext, useContext, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, Bell, BriefcaseBusiness, Building2, ChevronDown, Clock3, Factory, Globe2, MapPin, Menu, Plus, Star, X } from 'lucide-react';
import { areas, jobTypes, localize, trades } from '../shared/catalog.js';
import { infoLinks, legalLinks, siteName } from './site-info.js';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export function Brand() {
  return <Link to="/" className="brand"><img src="/localsathi.svg" alt="" width="34" height="34" /><span>{siteName}</span></Link>;
}

export function Header({ onHero = false }) {
  const { t, lang, switchLanguage, user } = useApp();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const nav = [['/jobs', 'findJobs'], ['/workers', 'findWorkers'], ['/updates', 'updates']];
  const canPost = user?.role === 'company';
  return <header className={`topbar${onHero ? ' hero-topbar' : ''}`}>
    <div className="shell header-layout">
      <Brand />
      <nav className={`primary-nav ${menu ? 'nav-open' : ''}`} aria-label={t('menu')}>
        {nav.map(([path, label]) => <NavLink key={path} to={path} className={({ isActive }) => isActive || (path === '/jobs' && pathname === '/') ? 'nav-active' : ''} onClick={() => setMenu(false)}>{t(label)}</NavLink>)}
      </nav>
      <div className="header-actions">
        <button className="language-button" type="button" onClick={switchLanguage} lang={lang === 'en' ? 'hi' : 'en'}><Globe2 size={14} aria-hidden="true" />{t('english')}</button>
        <Link to={user ? '/dashboard' : '/sign-in'} className="sign-in-link">{t(user ? 'dashboard' : 'signIn')}</Link>
        {canPost && <Link to="/post-job" className="button primary header-post"><Plus size={18} aria-hidden="true" />{t('postJob')}</Link>}
        <button className="mobile-toggle icon-button" type="button" aria-label={t(menu ? 'close' : 'menu')} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
      {menu && <div className="mobile-auth"><Link to={user ? '/dashboard' : '/sign-in'} onClick={() => setMenu(false)}>{t(user ? 'dashboard' : 'signIn')}</Link>{canPost && <Link to="/post-job" onClick={() => setMenu(false)}>{t('postJob')}</Link>}</div>}
    </div>
  </header>;
}

export function Footer() {
  const { t, openSupport } = useApp();
  return <footer className="site-footer">
    <div className="shell footer-layout">
      <div><Brand /><p>{t('footer')}</p></div>
      <nav className="footer-links" aria-label={t('marketplaceLinks')}>
        <strong className="footer-label">{t('marketplaceLinks')}</strong>
        <Link to="/jobs">{t('findJobs')}</Link>
        <Link to="/workers">{t('findWorkers')}</Link>
        <Link to="/updates">{t('updates')}</Link>
        <Link to="/register?role=worker">{t('joinWorker')}</Link>
        <Link to="/register?role=company">{t('joinCompany')}</Link>
      </nav>
      <nav className="footer-links" aria-label={t('siteInfoLinks')}>
        <strong className="footer-label">{t('siteInfoLinks')}</strong>
        {infoLinks.map(([path, label]) => <Link to={path} key={path}>{t(label)}</Link>)}
        <button type="button" className="footer-link-button" onClick={openSupport}>
          <img src="/support-mark.png" width="18" height="18" alt="" />
          <span>{t('helpSupport')}</span>
        </button>
      </nav>
      <nav className="footer-links" aria-label={t('policiesHeading')}>
        <strong className="footer-label">{t('policiesHeading')}</strong>
        {legalLinks.map(([path, label]) => <Link to={path} key={path}>{t(label)}</Link>)}
      </nav>
    </div>
  </footer>;
}

export function Field({ label, hint, children, wide }) {
  return <label className={`field ${wide ? 'wide' : ''}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Select({ children, ...props }) {
  return <span className="select-wrap"><select {...props}>{children}</select><ChevronDown size={15} aria-hidden="true" /></span>;
}

export function CatalogOptions({ catalog }) {
  const { lang } = useApp();
  return Object.entries(catalog).map(([key, label]) => <option key={key} value={key}>{localize(label, lang)}</option>);
}

const fieldMessageKeys = {
  payMax: 'fieldPayMax',
  skills: 'fieldSkills',
  description: 'fieldDescription',
  password: 'fieldPassword',
  phone: 'fieldPhone',
  name: 'fieldName',
  title: 'fieldName',
};

export function ErrorMessage({ error }) {
  const { t } = useApp();
  if (!error) return null;
  const fieldHintKey = error.fields?.map((path) => fieldMessageKeys[path.split('.')[0]]).find(Boolean);
  return <p className="form-error" role="alert">{t(fieldHintKey || error.message)}</p>;
}

export function ResourceState({ resource, empty, children }) {
  const { t } = useApp();
  if (resource.pending) return <div className="empty-state" role="status">{t('loading')}</div>;
  if (resource.error) return <div className="empty-state"><ErrorMessage error={resource.error} /><button className="button outline" onClick={resource.reload}>{t('retry')}</button></div>;
  if (empty || !resource.data) return null;
  return children;
}

export function PageTitle({ title, text, children }) {
  return <div className="page-heading"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{children}</div>;
}

export function Experience({ years, minimum = false }) {
  const { t } = useApp();
  if (!years && minimum) return t('fresher');
  return `${years}${minimum ? '+' : ''} ${t(years === 1 ? 'year' : 'years')}`;
}

export function Pay({ job }) {
  const { lang, t } = useApp();
  const number = new Intl.NumberFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { maximumFractionDigits: 0 });
  const amount = `₹${number.format(job.payMin)}${job.payMin === job.payMax ? '' : ` – ₹${number.format(job.payMax)}`}`;
  return <><strong>{amount}</strong> <span>{t(job.type === 'daily-shift' ? 'day' : 'month')}</span></>;
}

export function RelativeTime({ date }) {
  const { lang, t } = useApp();
  const diffMs = new Date(date).getTime() - Date.now();
  const minutes = Math.round(diffMs / 60_000);
  const relative = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  let text;
  if (Math.abs(minutes) < 1) {
    text = t('justNow');
  } else if (Math.abs(minutes) < 60) {
    text = relative.format(minutes, 'minute');
  } else {
    const hours = Math.round(diffMs / 3600_000);
    text = Math.abs(hours) < 24 ? relative.format(hours, 'hour') : relative.format(Math.round(hours / 24), 'day');
  }
  return <time dateTime={date} title={new Date(date).toLocaleDateString(lang, { timeZone: 'Asia/Kolkata' })}>{text}</time>;
}

const tradeIcons = { cnc: Factory, welding: BriefcaseBusiness, fitter: Building2 };

export function JobCard({ job }) {
  const { lang, t } = useApp();
  const TradeIcon = tradeIcons[job.trade] || Factory;
  return <article className="job-card listing-card">
    <div className={`job-icon trade-${job.trade}`}><TradeIcon size={23} strokeWidth={1.8} /></div>
    <div className="job-card-main">
      <div className="job-line"><h3><Link to={`/jobs/${job._id}`}>{localize(job.title, lang)}</Link></h3>{job.urgent && <span className="badge urgent">{t('urgent')}</span>}</div>
      <p className="company-name">{job.company}</p>
      <div className="job-meta"><span><MapPin size={15} />{localize(areas[job.area], lang)}</span><span><BriefcaseBusiness size={15} />{localize(jobTypes[job.type], lang)}</span><span><Clock3 size={15} /><Experience years={job.experience} minimum /></span></div>
      <div className="tag-row">{job.skills.map((skill) => <span key={skill} className="tag">{skill}</span>)}{job.demo && <span className="badge sample">{t('sample')}</span>}</div>
    </div>
    <div className="job-card-side"><div className="pay"><Pay job={job} /></div><Link className="button soft" to={`/jobs/${job._id}`}>{t('viewJob')} <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
  </article>;
}

export function WorkerCard({ worker, select }) {
  const { lang, t, user } = useApp();
  const initials = worker.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase();
  return <article className="job-card worker-card">
    <div className={`job-icon avatar trade-${worker.trade}`}>{initials}</div>
    <div className="job-card-main">
      <div className="job-line"><h3>{worker.name}</h3>{worker.demo && <span className="badge sample">{t('sample')}</span>}</div>
      <p className="company-name">{localize(trades[worker.trade], lang)}</p>
      <div className="job-meta"><span><MapPin size={15} />{localize(areas[worker.area], lang)}</span><span><Clock3 size={15} /><Experience years={worker.experience} /></span></div>
      <div className="tag-row">{worker.skills.map((skill) => <span key={skill} className="tag">{skill}</span>)}</div>
      {worker.recentComments?.length > 0 && (
        <ul className="worker-reviews">
          {worker.recentComments.map((entry, index) => (
            <li key={index}><Star size={13} fill="currentColor" aria-hidden="true" /><span>{entry.comment}</span></li>
          ))}
        </ul>
      )}
    </div>
    <div className="job-card-side">
      <div className="rating">{worker.rating ? <><Star size={17} fill="currentColor" /><strong>{worker.rating.average.toFixed(1)}</strong><span>({worker.rating.count})</span></> : <span>{t('ratingPending')}</span>}</div>
      {!worker.demo && user?.role === 'company' && <button className="button soft" onClick={() => select(worker)}>{t('invite')}</button>}
      {!worker.demo && !user && <Link className="button soft" to="/sign-in?next=%2Fworkers">{t('invite')}</Link>}
    </div>
  </article>;
}

export function UpdateList({ items }) {
  const { lang, t } = useApp();
  if (!items.length) return <p className="panel-text">{t('noUpdates')}</p>;
  return <ul className="update-list">{items.map((job) => <li key={job._id}>
    <Link to={`/jobs/${job._id}`}>
      <span className={`update-icon ${job.urgent ? 'new-urgent' : ''}`}><Bell size={16} strokeWidth={2} /></span>
      <span><strong>{localize(job.title, lang)}</strong><span className="update-company">{job.company}</span><span className="update-date"><RelativeTime date={job.postedAt} />{job.demo && <> · {t('sample')}</>}</span></span>
    </Link>
  </li>)}</ul>;
}
