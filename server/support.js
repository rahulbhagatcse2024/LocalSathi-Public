import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { areas, localize, trades } from '../shared/catalog.js';

const supportSchema = z.object({
  message: z.string().trim().min(1).max(600),
  lang: z.enum(['en', 'hi']).default('en'),
  sessionId: z.string().trim().max(80).optional(),
});

const defaultSuggestions = {
  en: [
    'How do I apply for a job?',
    'When is contact shared?',
    'How do workers appear in the directory?',
    'How do companies post jobs and rate work?',
  ],
  hi: [
    'काम के लिए आवेदन कैसे करें?',
    'संपर्क जानकारी कब दिखती है?',
    'कामगार सूची में प्रोफ़ाइल कैसे दिखेगी?',
    'कंपनी भर्ती पोस्ट और रेटिंग कैसे दे?',
  ],
};

function parseWebhookUrl(raw) {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

async function askN8nWebhook({ webhookUrl, token, message, lang, sessionId }) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ chatInput: message, message, lang, sessionId: sessionId || 'web-visitor', source: 'local-sathi-support' }),
  });
  if (!response.ok) throw new Error(`n8n webhook returned ${response.status}`);
  const payload = await response.json().catch(() => null);
  const reply = payload?.reply || payload?.output || payload?.text || payload?.message || (Array.isArray(payload) ? payload[0]?.output || payload[0]?.reply : null);
  if (typeof reply !== 'string' || !reply.trim()) throw new Error('Empty n8n webhook response');
  return {
    reply: reply.trim(),
    suggestions: Array.isArray(payload?.suggestions) && payload.suggestions.length ? payload.suggestions.slice(0, 4) : defaultSuggestions[lang],
    source: 'n8n',
  };
}

function localSupportReply(message, lang, stats) {
  const text = message.toLowerCase();
  const hi = lang === 'hi';
  const tradeNames = Object.values(trades).slice(0, 6).map((label) => localize(label, lang)).join(', ');
  const areaNames = Object.values(areas).map((label) => localize(label, lang)).join(', ');

  if (/apply|आवेदन|eligib|match|योग्य|अनुभव|experience|नौकरी|job/.test(text) && !/post|पंजी|register|hire|भर्ती पोस्ट/.test(text)) {
    return {
      reply: hi
        ? `अभी साइट पर ${stats.openJobs} खुली नौकरियाँ हैं। आवेदन करने के लिए कामगार खाते से लॉग इन करें — आपकी प्रोफ़ाइल का काम (trade) और न्यूनतम अनुभव नौकरी की शर्तों से मेल खाना चाहिए। आप "काम खोजें" पेज पर इलाके या हुनर से फ़िल्टर कर सकते हैं।`
        : `There are currently ${stats.openJobs} open job listings. Sign in with a worker account to apply — your profile trade must match the job and your experience must meet the minimum requirement. You can filter listings on Find jobs by area, trade, job type, or experience.`,
      suggestions: defaultSuggestions[lang],
      links: [{ label: hi ? 'काम खोजें' : 'Find jobs', to: '/jobs' }, { label: hi ? 'कामगार खाता बनाएँ' : 'Join as a worker', to: '/register?role=worker' }],
      source: 'assistant',
    };
  }

  if (/contact|phone|email|संपर्क|नंबर|फ़ोन|ईमेल|privacy|गोपनीय/.test(text)) {
    return {
      reply: hi
        ? 'गोपनीयता के लिए संपर्क जानकारी (ईमेल और यदि जोड़ा गया हो तो फ़ोन नंबर) केवल तभी दोनों पक्षों के डैशबोर्ड में दिखती है जब आवेदन "नियुक्त" (Hired) या "काम पूरा" (Completed) स्थिति में पहुँच जाता है। कामगार सूची में ईमेल या फ़ोन नंबर सार्वजनिक नहीं दिखाया जाता।'
        : 'For privacy, contact details (email and optional phone number) stay hidden until an application reaches the Hired or Completed stage, when both parties see them on their dashboard. Public worker directory cards never expose private contact details.',
      suggestions: defaultSuggestions[lang],
      links: [{ label: hi ? 'मेरा डैशबोर्ड' : 'My dashboard', to: '/dashboard' }, { label: hi ? 'संपर्क पेज' : 'Contact page', to: '/contact' }],
      source: 'assistant',
    };
  }

  if (/directory|visible|opt|available|सूची|दिख|प्रोफ़ाइल|rating|रेटिंग|review/.test(text)) {
    return {
      reply: hi
        ? `अभी ${stats.availableWorkers} कामगार कामगार सूची में उपलब्ध हैं। सूची में दिखने के लिए अपनी कामगार प्रोफ़ाइल में "मैं काम के लिए उपलब्ध हूँ" विकल्प चुनें। काम पूरा होने के बाद नियोक्ता 1 से 5 स्टार रेटिंग और टिप्पणी दे सकते हैं, जो कामगार सूची में दिखती है।`
        : `Currently ${stats.availableWorkers} workers are listed in the directory. Workers appear only when they opt in ("I'm available for work") during signup or on their dashboard. After a job is marked Completed, the employer can submit one 1–5 star rating and comment that shows on the worker directory.`,
      suggestions: defaultSuggestions[lang],
      links: [{ label: hi ? 'कामगार खोजें' : 'Find workers', to: '/workers' }, { label: hi ? 'मेरा डैशबोर्ड' : 'My dashboard', to: '/dashboard' }],
      source: 'assistant',
    };
  }

  if (/post|company|employer|invite|hire|कंपनी|नियोक्ता|भर्ती|निमंत्रण|बुला/.test(text)) {
    return {
      reply: hi
        ? 'नियोक्ता (Company) खाते से आप "भर्ती पोस्ट करें" पर जाकर नई नौकरी डाल सकते हैं, "कामगार खोजें" से उपलब्ध कुशल कामगारों को आवेदन के लिए निमंत्रण भेज सकते हैं, और डैशबोर्ड से शॉर्टलिस्ट, नियुक्त या काम पूरा दर्ज कर सकते हैं।'
        : 'With an Employer (company) account, you can publish openings from Post a job, invite matching workers from Find workers, and move applications through Shortlisted, Hired, and Completed (or close/edit postings) from My dashboard.',
      suggestions: defaultSuggestions[lang],
      links: [{ label: hi ? 'भर्ती पोस्ट करें' : 'Post a job', to: '/post-job' }, { label: hi ? 'कंपनी पंजीकृत करें' : 'Register a company', to: '/register?role=company' }],
      source: 'assistant',
    };
  }

  if (/area|location|pithampur|trade|skill|इलाका|पीथमपुर|काम का|मशीन/.test(text)) {
    return {
      reply: hi
        ? `Local Sathi इन इलाकों को कवर करता है: ${areaNames}। प्रमुख कामों में ${tradeNames} आदि शामिल हैं।`
        : `Local Sathi currently covers: ${areaNames}. Supported trades include ${tradeNames}, and more.`,
      suggestions: defaultSuggestions[lang],
      links: [{ label: hi ? 'काम खोजें' : 'Find jobs', to: '/jobs' }, { label: hi ? 'कामगार खोजें' : 'Find workers', to: '/workers' }],
      source: 'assistant',
    };
  }

  if (/sample|demo|उदाहरण/.test(text)) {
    return {
      reply: hi
        ? '"उदाहरण" (Sample) टैग वाले काम और कामगार केवल साइट देखने के लिए हैं—उन पर असली आवेदन या निमंत्रण नहीं भेजा जा सकता। असली आवेदन आज़माने के लिए एक नया नियोक्ता और कामगार खाता बनाएँ।'
        : 'Listings and profiles badged "Sample" are preview examples—you cannot apply to or invite sample records. Register a real employer and worker account to try live applications and ratings.',
      suggestions: defaultSuggestions[lang],
      links: [{ label: hi ? 'खाता बनाएँ' : 'Create account', to: '/register' }],
      source: 'assistant',
    };
  }

  return {
    reply: hi
      ? `नमस्ते! मैं Local Sathi सहायता सहायक हूँ। अभी ${stats.openJobs} खुली नौकरियाँ और ${stats.availableWorkers} उपलब्ध कामगार सूचीबद्ध हैं। आप नौकरी खोजने, कामगार सूची में जुड़ने, कंपनी भर्ती पोस्ट, या संपर्क गोपनीयता के बारे में कुछ भी पूछ सकते हैं।`
      : `Hi! I'm the Local Sathi support assistant. Right now there are ${stats.openJobs} open jobs and ${stats.availableWorkers} available workers listed. Ask me about applying for jobs, joining the worker directory, posting openings, hiring steps, or contact privacy.`,
    suggestions: defaultSuggestions[lang],
    links: [{ label: hi ? 'काम खोजें' : 'Find jobs', to: '/jobs' }, { label: hi ? 'संपर्क और सहायता' : 'Contact & Legal', to: '/contact' }],
    source: 'assistant',
  };
}

export function createSupport(db, demo) {
  const router = Router();
  const jobs = db.collection('jobs');
  const users = db.collection('users');
  const sampleFilter = demo ? {} : { demo: { $ne: true } };
  const supportLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'tooManyRequests' } });

  router.post('/support', supportLimit, async (request, response) => {
    const { message, lang, sessionId } = supportSchema.parse(request.body);
    const webhookUrl = parseWebhookUrl(process.env.N8N_CHAT_WEBHOOK_URL);

    if (webhookUrl) {
      try {
        const result = await askN8nWebhook({
          webhookUrl,
          token: process.env.N8N_CHAT_TOKEN,
          message,
          lang,
          sessionId,
        });
        return response.json(result);
      } catch (error) {
        console.warn('Support webhook fallback:', error.message);
      }
    }

    const [openJobs, availableWorkers] = await Promise.all([
      jobs.countDocuments({ open: true, ...sampleFilter }),
      users.countDocuments({ role: 'worker', available: true, ...sampleFilter }),
    ]);

    response.json(localSupportReply(message, lang, { openJobs, availableWorkers }));
  });

  return router;
}
