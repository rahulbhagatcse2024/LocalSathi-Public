import { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { localize } from '../shared/catalog.js';
import { communitySections, grievanceSections, privacySections, termsSections } from './policy-copy.js';
import { infoLinks, legalLinks, readPublicContact } from './site-info.js';
import { PageTitle, useApp } from './ui.jsx';

const contact = readPublicContact(import.meta.env);

function ContactChannel({ label, value, url, fallback }) {
  return <div><dt>{label}</dt><dd>{url ? <a href={url}>{value}</a> : value || fallback}</dd></div>;
}

function ContactDetails({ legal = false }) {
  const { t } = useApp();
  const email = legal ? contact.legal : contact.support;
  return <dl className="contact-details">
    {contact.operator && <ContactChannel label={t('operatorLabel')} value={contact.operator} />}
    {legal && contact.grievanceContact && <ContactChannel label={t('grievanceContactLabel')} value={contact.grievanceContact} />}
    <ContactChannel label={t(legal ? 'legalMailbox' : 'supportMailbox')} value={email} url={email ? 'mailto:' + email : ''} fallback={t('contactPending')} />
    {!legal && contact.phoneLink && <ContactChannel label={t('businessPhone')} value={contact.phone} url={'tel:' + contact.phoneLink} />}
    {contact.address && <ContactChannel label={t('businessAddress')} value={contact.address} />}
    <ContactChannel label={t('serviceArea')} value={t('location')} />
  </dl>;
}

function PolicySections({ sections }) {
  const { lang, t } = useApp();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const frame = requestAnimationFrame(() => {
      const heading = document.getElementById(hash.slice(1));
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView();
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, sections]);
  return <>
    <nav className="policy-contents" aria-label={t('policyContents')}>
      <h2>{t('policyContents')}</h2>
      <ol>{sections.map(({ id, title }) => <li key={id}><Link to={'#' + id}>{localize(title, lang)}</Link></li>)}</ol>
    </nav>
    <div className="policy-sections">
      {sections.map(({ id, title, text }, index) => <section key={id}>
        <h2 id={id} tabIndex={-1}><span aria-hidden="true">{index + 1}.</span> {localize(title, lang)}</h2>
        <p>{localize(text, lang)}</p>
      </section>)}
    </div>
  </>;
}

function Policy({ sections }) {
  const { t } = useApp();
  return <>
    <p className="policy-note">{t('policyDraft')}</p>
    <PolicySections sections={sections} />
    <p><Link className="info-link" to="/legal">{t('legalSite')}</Link></p>
  </>;
}

function About() {
  const { t } = useApp();
  return <>
    <p>{t('aboutDescription')}</p>
    <div className="button-row"><Link className="button primary" to="/jobs">{t('findJobs')}</Link><Link className="button outline" to="/workers">{t('findWorkers')}</Link></div>
  </>;
}

function Contact() {
  const { t } = useApp();
  return <>
    <p>{t('contactDescription')}</p>
    <ContactDetails />
    <p><Link className="info-link" to="/legal">{t('legalSite')}</Link></p>
  </>;
}

function Legal() {
  const { t } = useApp();
  return <>
    <p>{t('legalDescription')}</p>
    <ContactDetails legal />
    <PolicySections sections={grievanceSections} />
  </>;
}

const content = {
  about: About,
  contact: Contact,
  terms: () => <Policy sections={termsSections} />,
  privacy: () => <Policy sections={privacySections} />,
  communityGuidelines: () => <Policy sections={communitySections} />,
  legal: Legal,
};

export function InfoPage({ page }) {
  const { t } = useApp();
  const Content = content[page];
  return <main className="shell main-shell info-shell">
    <PageTitle title={t(page + 'Site')} />
    <div className="info-layout">
      <article className="info-content"><Content /></article>
      <nav className="info-nav" aria-label={t('relatedSitePages')}>
        {[...infoLinks, ...legalLinks].map(([path, label]) => <NavLink key={path} to={path}>{t(label)}</NavLink>)}
      </nav>
    </div>
  </main>;
}
