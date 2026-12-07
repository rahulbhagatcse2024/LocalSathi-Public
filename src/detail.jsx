import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { BriefcaseBusiness, Clock3, Factory, MapPin } from 'lucide-react';
import { areas, jobTypes, localize } from '../shared/catalog.js';
import { api, useResource } from './client.js';
import { ErrorMessage, Experience, PageTitle, Pay, ResourceState, useApp } from './ui.jsx';

function JobApplication({ job, published }) {
  const { t, user, sessionLoading } = useApp();
  const [state, setState] = useState({ pending: false });
  const qualified = user?.trade === job.trade && user.experience >= job.experience;
  async function apply() {
    setState({ pending: true });
    try {
      await api(`/jobs/${job._id}/apply`, { method: 'POST' });
      setState({ success: true });
    } catch (error) { setState({ error }); }
  }
  return <aside className="panel apply-panel">
    <div className="pay"><Pay job={job} /></div>
    {published && <p className="form-success" role="status">{t('postingPublished')}</p>}
    {!job.open && <p>{t('jobClosed')}</p>}
    {job.open && job.demo && <p>{t('checkoutSample')}</p>}
    {job.open && !job.demo && !user && !sessionLoading && <Link to={`/sign-in?next=${encodeURIComponent(`/jobs/${job._id}`)}`} className="button primary">{t('applySignIn')}</Link>}
    {job.open && !job.demo && user?.role === 'company' && !published && <p>{t('roleWorkerOnly')}</p>}
    {job.open && !job.demo && user?.role === 'worker' && <>
      {state.success ? <><p className="form-success" role="status">{t('applicationSent')}</p><Link to="/dashboard" className="button soft">{t('dashboard')}</Link></> : <>
        {qualified ? <button className="button primary" disabled={state.pending} onClick={apply}>{t('apply')}</button> : <><p>{t('applyMismatch')}</p><Link to="/dashboard" className="button soft">{t('myProfile')}</Link></>}
        <ErrorMessage error={state.error} />
      </>}
    </>}
  </aside>;
}

export function JobDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { t, lang } = useApp();
  const resource = useResource(`/jobs/${encodeURIComponent(id)}`);
  const job = resource.data?.job;
  return <main className="shell main-shell detail-page">
    <Link className="back-link" to="/jobs">{t('backToJobs')}</Link>
    <ResourceState resource={resource}>{job && <>
      <div className="detail-header"><span className="job-icon"><Factory size={27} /></span><PageTitle title={localize(job.title, lang)} text={job.company} />{job.urgent && <span className="badge urgent">{t('urgent')}</span>}{job.demo && <span className="badge sample">{t('sample')}</span>}</div>
      <div className="browse-grid"><section className="panel detailed-job">
        <div className="job-meta"><span><MapPin size={17} />{localize(areas[job.area], lang)}</span><span><BriefcaseBusiness size={17} />{localize(jobTypes[job.type], lang)}</span><span><Clock3 size={17} /><Experience years={job.experience} minimum /></span></div>
        <h2>{t('aboutJob')}</h2><p className="job-description">{localize(job.description, lang)}</p>
        {job.skills.length > 0 && <><h2>{t('skillsNeeded')}</h2><div className="tag-row">{job.skills.map((skill) => <span key={skill} className="tag">{skill}</span>)}</div></>}
      </section><JobApplication key={job._id} job={job} published={location.state?.published} /></div>
    </>}</ResourceState>
  </main>;
}
