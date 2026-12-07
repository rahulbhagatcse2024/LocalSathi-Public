import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Factory, MapPin, UserRound } from 'lucide-react';
import { areas, jobTypes, trades } from '../shared/catalog.js';
import { localAuthPath } from '../shared/auth-path.js';
import { api, useResource } from './client.js';
import { CatalogOptions, ErrorMessage, Field, PageTitle, Select, useApp } from './ui.jsx';

function skillsList(value) {
  return String(value).split(',').map((skill) => skill.trim()).filter(Boolean);
}

export function workerData(data) {
  return {
    name: data.get('name'),
    area: data.get('area'),
    trade: data.get('trade'),
    experience: data.get('experience'),
    skills: skillsList(data.get('skills')),
    available: data.has('available'),
    phone: String(data.get('phone') || '').trim(),
  };
}

export function CatalogField({ label, name, catalog, value }) {
  const { t } = useApp();
  return <Field label={label}><Select name={name} required defaultValue={value || ''}><option value="" disabled>{t('choose')}</option><CatalogOptions catalog={catalog} /></Select></Field>;
}

export function WorkerFields({ user, includePhone = true }) {
  const { t } = useApp();
  return <>
    <CatalogField label={t('trade')} name="trade" catalog={trades} value={user?.trade} />
    <Field label={t('experienceYears')}><input name="experience" type="number" min="0" max="60" required defaultValue={user?.experience ?? 0} /></Field>
    {includePhone && <Field label={t('phone')} hint={t('phoneHint')} wide><input name="phone" type="tel" maxLength={20} defaultValue={user?.phone || ''} /></Field>}
    <Field label={t('skills')} hint={t('skillsHint')} wide><input name="skills" maxLength={280} defaultValue={user?.skills?.join(', ')} /></Field>
    <label className="check-field wide"><input type="checkbox" name="available" defaultChecked={user?.available ?? false} />{t('directoryConsent')}</label>
  </>;
}

function AuthShell({ icon: Icon, title, text, children }) {
  return <main className="shell main-shell auth-shell"><section className="panel auth-panel"><span className="panel-icon auth-icon"><Icon size={25} /></span><PageTitle title={title} text={text} />{children}</section></main>;
}

function AccountLayout({ signup, complete, children }) {
  const { t } = useApp();
  return <main className="shell main-shell account-shell">
    <div className={`account-layout${signup ? ' account-layout-signup' : ''}`}>
      <aside className="account-aside">
        <p className="account-location"><MapPin size={17} aria-hidden="true" />{t('location')}</p>
        <h2>{t(signup ? 'accountSignupTitle' : 'accountLoginTitle')}</h2>
        <p>{t(signup ? 'accountSignupText' : 'accountLoginText')}</p>
        <Link to="/jobs" className="button outline">{t('findJobs')}</Link>
      </aside>
      <section className="account-form-panel">
        <PageTitle title={t(complete ? 'googleFinishProfile' : signup ? 'createAccount' : 'signInTitle')}
          text={t(complete ? 'googleFinishText' : signup ? 'registrationText' : 'signInText')} />
        {children}
      </section>
    </div>
  </main>;
}

function GoogleOption({ google, start }) {
  const { t } = useApp();
  const label = <><img src="/google-mark.png" width="18" height="18" alt="" />{t('continueGoogle')}</>;
  return <div className="account-google">
    {google.data?.enabled ? <>
      <a className="google-button" href={start}>{label}</a>
      <div className="account-divider"><span>{t('orEmail')}</span></div>
    </> : <>
      <button className="google-button" type="button" disabled aria-describedby="google-status">{label}</button>
      <p className="account-option-note" id="google-status">{t(google.pending ? 'loading' : google.error ? 'googleStatusUnknown' : 'googleUnavailable')}</p>
    </>}
  </div>;
}

export function AuthPage({ signup = false }) {
  const { t, updateUser } = useApp();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ pending: false });
  const [names, setNames] = useState({});
  const google = useResource('/auth/google');
  const role = params.get('role') === 'company' ? 'company' : 'worker';
  const next = localAuthPath(params.get('next'));
  const roleParams = new URLSearchParams({ role, next });
  const completing = signup && params.get('google') === '1';
  const profile = completing ? google.data?.profile : null;
  const start = '/api/auth/google/start?' + new URLSearchParams({ role, next, mode: signup ? 'register' : 'sign-in' });
  const googleError = ['googleUnavailable', 'googleSignInFailed', 'googleEmailInUse'].find((error) => error === params.get('googleError'));

  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const body = profile ? {} : { email: values.get('email'), password: values.get('password') };
    if (signup) {
      Object.assign(body, { role, name: values.get('name'), area: values.get('area'), phone: String(values.get('phone') || '').trim() });
      if (role === 'worker') Object.assign(body, workerData(values));
    }
    setState({ pending: true });
    try {
      const path = profile ? '/auth/google/register' : signup ? '/auth/register' : '/auth/login';
      const { user } = await api(path, { method: 'POST', body });
      updateUser(user);
      navigate(next, { replace: true });
    } catch (error) { setState({ error }); }
  }

  function changeRole(value) {
    if (value === role) return;
    const updated = new URLSearchParams(params);
    updated.set('role', value);
    updated.delete('googleError');
    setParams(updated, { replace: true, preventScrollReset: true });
    setState({ pending: false });
  }

  if (completing && google.pending) {
    return <AccountLayout signup complete><p role="status">{t('loading')}</p></AccountLayout>;
  }
  return <AccountLayout signup={signup} complete={Boolean(profile)}>
    {signup && <div className="role-switch" role="group" aria-label={t('register')}>
      {[['worker', UserRound], ['company', Factory]].map(([value, Icon]) => <button key={value} className={role === value ? 'selected' : ''} aria-pressed={role === value} disabled={state.pending} onClick={() => changeRole(value)} type="button"><Icon size={18} />{t(value)}</button>)}
    </div>}
    {googleError && <p className="form-error" role="alert">{t(googleError)}</p>}
    {completing && !profile && <p className="form-error" role="alert">{t('googleSessionExpired')}</p>}
    {profile ? <p className="account-verified">{t('googleVerifiedEmail')} <strong>{profile.email}</strong></p> : <GoogleOption google={google} start={start} />}
    <form className="form-grid account-form" onSubmit={submit}>
      {signup && <>
        <Field label={t(role === 'worker' ? 'yourName' : 'companyName')}><input name="name" autoComplete={role === 'worker' ? 'name' : 'organization'} value={names[role] ?? (role === 'worker' ? profile?.name : '') ?? ''} onChange={(event) => setNames({ ...names, [role]: event.target.value })} minLength={2} maxLength={100} required /></Field>
        <CatalogField label={t('area')} name="area" catalog={areas} />
      </>}
      {!profile && <>
        <Field label={t('email')} wide={!signup}><input name="email" type="email" autoComplete={signup ? 'email' : 'username'} required maxLength={254} /></Field>
        <Field label={t('password')} hint={signup ? t('passwordHint') : undefined} wide={!signup}><input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} maxLength={128} required /></Field>
      </>}
      {signup && <>
        <fieldset className="form-grid registration-worker wide" hidden={role !== 'worker'} disabled={role !== 'worker'}><WorkerFields includePhone={false} /></fieldset>
        <Field label={t('phone')} hint={t('phoneHint')} wide><input name="phone" type="tel" maxLength={20} /></Field>
      </>}
      {signup && <p className="wide signup-policy">{t('signupPolicy')} <Link to="/terms">{t('termsSite')}</Link> · <Link to="/privacy">{t('privacySite')}</Link></p>}
      <div className="wide"><ErrorMessage error={state.error} /><button className="button primary form-submit" disabled={state.pending} type="submit">{t(state.pending ? 'loading' : signup ? 'createAccount' : 'signIn')}</button></div>
    </form>
    <p className="auth-switch">{t(signup ? 'alreadyAccount' : 'newHere')} <Link to={`/${signup ? 'sign-in' : 'register'}?${roleParams}`}>{t(signup ? 'signIn' : 'createAccount')}</Link></p>
  </AccountLayout>;
}


export function PostJobPage() {
  const { t, user, sessionLoading } = useApp();
  const navigate = useNavigate();
  const [state, setState] = useState({ pending: false });
  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = Object.fromEntries(data);
    body.skills = skillsList(data.get('skills'));
    body.urgent = data.has('urgent');
    if (Number(body.payMax) < Number(body.payMin)) {
      return setState({ error: { message: 'fieldPayMax' } });
    }
    if (body.skills.length > 8 || body.skills.some((skill) => skill.length > 35)) {
      return setState({ error: { message: 'fieldSkills' } });
    }
    setState({ pending: true });
    try {
      const { job } = await api('/jobs', { method: 'POST', body });
      navigate(`/jobs/${job._id}`, { state: { published: true } });
    } catch (error) { setState({ error }); }
  }
  if (sessionLoading) return <main className="shell main-shell"><div role="status" className="empty-state">{t('loading')}</div></main>;
  if (user?.role !== 'company') return <AuthShell icon={Factory} title={t('postingTitle')} text={t('loginToPost')}>
    <div className="button-row"><Link to="/register?role=company&next=%2Fpost-job" className="button primary">{t('joinCompany')}</Link><Link to="/sign-in?role=company&next=%2Fpost-job" className="button outline">{t('signIn')}</Link></div>
  </AuthShell>;
  return <AuthShell icon={Factory} title={t('postingTitle')} text={t('postingText')}>
    <form onSubmit={submit} className="form-grid">
      <Field label={t('jobTitle')} wide><input name="title" required minLength={2} maxLength={100} placeholder={t('jobTitleHint')} /></Field>
      <CatalogField label={t('trade')} name="trade" catalog={trades} />
      <CatalogField label={t('area')} name="area" catalog={areas} value={user.area} />
      <CatalogField label={t('jobType')} name="type" catalog={jobTypes} />
      <Field label={t('experienceYears')}><input name="experience" type="number" min="0" max="60" required defaultValue="0" /></Field>
      <Field label={t('minPay')}><input name="payMin" type="number" min="1" max="1000000" required /></Field>
      <Field label={t('maxPay')}><input name="payMax" type="number" min="1" max="1000000" required /></Field>
      <p className="field-hint wide">{t('payHint')}</p>
      <Field label={t('skills')} hint={t('skillsHint')} wide><input name="skills" maxLength={280} /></Field>
      <Field label={t('description')} wide><textarea name="description" rows="4" minLength={10} maxLength={1800} required /></Field>
      <label className="check-field wide"><input type="checkbox" name="urgent" />{t('urgent')}</label>
      <div className="wide"><ErrorMessage error={state.error} /><button className="button primary form-submit" type="submit" disabled={state.pending}>{t('postJob')}</button></div>
    </form>
  </AuthShell>;
}
