import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { localize } from '../shared/catalog.js';
import { AuthPage, PostJobPage } from './accounts.jsx';
import { JobsPage, UpdatesPage, WorkersPage } from './browse.jsx';
import { api } from './client.js';
import { DashboardPage } from './dashboard.jsx';
import { JobDetailPage } from './detail.jsx';
import { InfoPage } from './info.jsx';
import { siteName } from './site-info.js';
import { SupportWidget } from './support.jsx';
import { AppContext, Footer, Header, PageTitle } from './ui.jsx';
import { copy } from './strings.js';
import '@fontsource-variable/onest/wght.css';
import '@fontsource-variable/noto-serif-devanagari/wght.css';
import '@fontsource/google-sans/latin-500.css';
import './styles.css';

function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('localsathi-language') === 'hi' ? 'hi' : 'en');
  const [user, updateUser] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [supportOpen, setSupportOpen] = useState(false);
  const { pathname } = useLocation();
  const t = (key) => localize(copy[key] || copy.serverError, lang);

  useEffect(() => {
    const controller = new AbortController();
    api('/auth/me', { signal: controller.signal })
      .then(({ user }) => { updateUser(user); setSessionLoading(false); })
      .catch((error) => { if (error.name !== 'AbortError') setSessionLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('localsathi-language', lang);
    document.title = siteName + (lang === 'hi' ? ' | घर के पास काम' : ' | Skilled work close to home');
  }, [lang]);

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return <AppContext.Provider value={{
    lang,
    t,
    user,
    sessionLoading,
    updateUser,
    switchLanguage: () => setLang((current) => (current === 'hi' ? 'en' : 'hi')),
    supportOpen,
    setSupportOpen,
    openSupport: () => setSupportOpen(true),
  }}>
    <Header onHero={pathname === '/'} />
    <Routes>
      <Route path="/" element={<JobsPage key="home" home />} />
      <Route path="/jobs" element={<JobsPage key="jobs" />} />
      <Route path="/jobs/:id" element={<JobDetailPage />} />
      <Route path="/workers" element={<WorkersPage />} />
      <Route path="/updates" element={<UpdatesPage />} />
      <Route path="/sign-in" element={<AuthPage key="sign-in" />} />
      <Route path="/register" element={<AuthPage key="register" signup />} />
      <Route path="/post-job" element={<PostJobPage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      {Object.entries({ about: 'about', contact: 'contact', terms: 'terms', privacy: 'privacy', 'community-guidelines': 'communityGuidelines', legal: 'legal' }).map(([path, page]) =>
        <Route key={path} path={'/' + path} element={<InfoPage page={page} />} />
      )}
      <Route path="*" element={<main className="shell main-shell"><PageTitle title={t('notFound')} /></main>} />
    </Routes>
    <Footer />
    <SupportWidget />
  </AppContext.Provider>;
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
