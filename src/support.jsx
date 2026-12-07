import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, X } from 'lucide-react';
import { api } from './client.js';
import { useApp } from './ui.jsx';

function makeSessionId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `s_${Date.now()}`;
}

export function SupportWidget() {
  const { lang, t, supportOpen, setSupportOpen } = useApp();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sessionId] = useState(makeSessionId);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!supportOpen) return;
    inputRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSupportOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [supportOpen, setSupportOpen]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, pending, supportOpen]);

  async function sendQuestion(text) {
    const clean = text.trim();
    if (!clean || pending) return;
    setError('');
    setDraft('');
    setMessages((prev) => [...prev, { id: `${Date.now()}-u`, role: 'user', text: clean }]);
    setPending(true);
    try {
      const data = await api('/support', { method: 'POST', body: { message: clean, lang, sessionId } });
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-b`, role: 'bot', text: data.reply, suggestions: data.suggestions || [], links: data.links || [] },
      ]);
    } catch {
      setError(t('supportUnavailable'));
    } finally {
      setPending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendQuestion(draft);
  }

  const starters = [t('supportStarter1'), t('supportStarter2'), t('supportStarter3'), t('supportStarter4')];
  const latestSuggestions = [...messages].reverse().find((item) => item.role === 'bot' && item.suggestions?.length)?.suggestions || starters;

  return <>
    {!supportOpen && (
      <button type="button" className="support-launcher" onClick={() => setSupportOpen(true)} aria-label={t('helpSupport')}>
        <img src="/support-mark.png" width="27" height="27" alt="" />
        <span>{t('helpSupport')}</span>
      </button>
    )}
    {supportOpen && (
      <section className="support-drawer" role="dialog" aria-label={t('helpSupport')}>
        <header className="support-header">
          <div className="support-title">
            <img src="/support-mark.png" width="34" height="34" alt="" />
            <div>
              <h2>{t('helpSupport')}</h2>
              <p>{t('supportSubtitle')}</p>
            </div>
          </div>
          <button type="button" className="icon-button support-close" onClick={() => setSupportOpen(false)} aria-label={t('close')}>
            <X size={20} />
          </button>
        </header>

        <div className="support-messages" ref={listRef}>
          <div className="support-bubble bot">
            <p>{t('supportWelcome')}</p>
          </div>
          {messages.map((item) => (
            <div key={item.id} className={`support-bubble ${item.role}`}>
              <p>{item.text}</p>
              {item.links?.length > 0 && (
                <div className="support-links">
                  {item.links.map((link) => (
                    <Link key={link.to} to={link.to} onClick={() => setSupportOpen(false)}>{link.label}</Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          {pending && <div className="support-bubble bot"><p>{t('loading')}</p></div>}
        </div>

        <div className="support-chips" aria-label={t('supportSuggestions')}>
          {latestSuggestions.slice(0, 3).map((question) => (
            <button key={question} type="button" disabled={pending} onClick={() => sendQuestion(question)}>
              {question}
            </button>
          ))}
        </div>

        {error && <p className="form-error support-error" role="alert">{error}</p>}

        <form className="support-form" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={600}
            placeholder={t('supportPlaceholder')}
            aria-label={t('supportPlaceholder')}
          />
          <button className="button primary support-send" type="submit" disabled={pending || !draft.trim()} aria-label={t('supportSend')}>
            <Send size={16} aria-hidden="true" />
          </button>
        </form>
      </section>
    )}
  </>;
}
