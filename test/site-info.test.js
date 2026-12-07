import assert from 'node:assert/strict';
import test from 'node:test';
import { readPublicContact } from '../src/site-info.js';

test('an unconfigured site does not publish fabricated contact details', () => {
  assert.deepEqual(readPublicContact({}), {
    support: '', legal: '', phone: '', phoneLink: '', address: '', operator: '', grievanceContact: '',
  });
});

test('only valid, explicitly configured addresses are exposed as contact links', () => {
  const contact = readPublicContact({
    VITE_PUBLIC_SUPPORT_EMAIL: ' help@example.test ',
    VITE_PUBLIC_LEGAL_EMAIL: 'legal@example.test',
    VITE_PUBLIC_BUSINESS_PHONE: '+1 (202) 555-0104',
    VITE_PUBLIC_BUSINESS_ADDRESS: 'Building 1\nPithampur',
    VITE_PUBLIC_OPERATOR_NAME: ' Local Workshop Services ',
    VITE_PUBLIC_GRIEVANCE_CONTACT: ' Designated Contact ',
  });
  assert.deepEqual(contact, {
    support: 'help@example.test', legal: 'legal@example.test', phone: '+1 (202) 555-0104',
    phoneLink: '+12025550104', address: 'Building 1\nPithampur',
    operator: 'Local Workshop Services', grievanceContact: 'Designated Contact',
  });

  const rejected = readPublicContact({
    VITE_PUBLIC_SUPPORT_EMAIL: 'help@example.test?subject=unexpected',
    VITE_PUBLIC_LEGAL_EMAIL: 'not-a-mailbox',
    VITE_PUBLIC_BUSINESS_PHONE: 'Monday morning',
  });
  assert.equal(rejected.support, '');
  assert.equal(rejected.legal, '');
  assert.equal(rejected.phoneLink, '');
});
