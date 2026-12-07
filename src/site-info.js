export const siteName = 'Local Sathi';

const text = (value) => typeof value === 'string' ? value.trim() : '';

function mailbox(value) {
  const address = text(value);
  return /^[a-z0-9.!#$&'*+=_^`{}|~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(address) ? address : '';
}

export function readPublicContact(env) {
  const phone = text(env.VITE_PUBLIC_BUSINESS_PHONE);
  const digits = phone.replace(/[^\d]/g, '');
  const phoneLink = /^\+?[\d ().-]+$/.test(phone) && digits.length >= 7 && digits.length <= 15
    ? (phone.startsWith('+') ? '+' : '') + digits
    : '';

  return {
    support: mailbox(env.VITE_PUBLIC_SUPPORT_EMAIL),
    legal: mailbox(env.VITE_PUBLIC_LEGAL_EMAIL),
    phone: phoneLink ? phone : '',
    phoneLink,
    address: text(env.VITE_PUBLIC_BUSINESS_ADDRESS),
    operator: text(env.VITE_PUBLIC_OPERATOR_NAME),
    grievanceContact: text(env.VITE_PUBLIC_GRIEVANCE_CONTACT),
  };
}

export const infoLinks = [
  ['/about', 'aboutSite'],
  ['/contact', 'contactSite'],
];

export const legalLinks = [
  ['/terms', 'termsSite'],
  ['/privacy', 'privacySite'],
  ['/community-guidelines', 'communityGuidelinesSite'],
  ['/legal', 'legalSite'],
];
