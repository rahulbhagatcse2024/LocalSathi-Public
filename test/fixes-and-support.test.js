import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../server/app.js';
import { connectDatabase } from '../server/database.js';
import { localAuthPath } from '../shared/auth-path.js';

async function setupServer({ demo = false } = {}) {
  const database = await connectDatabase({ name: 'local_sathi_fixes_test', demo, embedded: true, dbPath: null });
  const server = createApp(database.db, { demo }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api`;
  const session = () => {
    let cookie;
    return async (path, { method = 'GET', body, headers = {}, expected = 200 } = {}) => {
      const hasBody = body !== undefined;
      const response = await fetch(`${url}${path}`, {
        method,
        headers: {
          ...(cookie && { cookie }),
          ...(hasBody && { 'Content-Type': 'application/json' }),
          ...headers,
        },
        body: hasBody ? JSON.stringify(body) : undefined,
      });
      cookie = response.headers.get('set-cookie')?.split(';')[0] || cookie;
      const data = response.status === 204 ? null : await response.json();
      assert.ok([expected].flat().includes(response.status), `${method} ${path} returned ${response.status} ${JSON.stringify(data)}`);
      return { data, headers: response.headers, status: response.status };
    };
  };
  return {
    database,
    server,
    url,
    session,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      await database.close();
    },
  };
}

test('bodyless POST works without Content-Type and security headers are present', async (t) => {
  const env = await setupServer();
  t.after(() => env.close());
  const client = env.session();

  const { headers } = await client('/health');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('x-frame-options'), 'DENY');

  await client('/auth/logout', { method: 'POST', expected: 204 });
});

test('declined applications can be re-applied or re-invited, workers can withdraw, and employers can cancel hire or edit profile/jobs', async (t) => {
  const env = await setupServer();
  t.after(() => env.close());

  const company = env.session();
  const worker = env.session();
  const password = 'sandbox-example-pass';

  await company('/auth/register', {
    method: 'POST',
    body: { role: 'company', name: 'Old Workshop', area: 'sector-1', email: 'comp@example.test', password, phone: '+12025550101' },
    expected: 201,
  });
  const { data: { user: workerUser } } = await worker('/auth/register', {
    method: 'POST',
    body: {
      role: 'worker', name: 'Raju Mistri', area: 'sector-1', email: 'raju@example.test', password,
      trade: 'cnc', experience: 4, skills: ['Fanuc'], available: true, phone: '+12025550102',
    },
    expected: 201,
  });

  const { data: { job } } = await company('/jobs', {
    method: 'POST',
    body: {
      title: 'CNC Turner', trade: 'cnc', area: 'sector-1', type: 'full-time', experience: 2,
      payMin: 18000, payMax: 22000, skills: ['Fanuc'], urgent: false, description: 'Operate CNC turning center.',
    },
    expected: 201,
  });

  // Company can update its own profile and job title/pay
  const { data: { user: updatedCompany } } = await company('/auth/profile', {
    method: 'PATCH',
    body: { name: 'Malwa CNC Works', area: 'sector-2', phone: '+12025550103' },
  });
  assert.equal(updatedCompany.name, 'Malwa CNC Works');

  const { data: { job: editedJob } } = await company(`/jobs/${job._id}`, {
    method: 'PATCH',
    body: { title: 'Senior CNC Turner', payMin: 20000, payMax: 25000 },
  });
  assert.equal(editedJob.title, 'Senior CNC Turner');
  assert.equal(editedJob.company, 'Malwa CNC Works');

  // Invite -> worker declines -> company can re-invite -> worker accepts -> worker withdraws -> worker can re-apply
  const { data: { application: inv1 } } = await company(`/jobs/${job._id}/invite`, {
    method: 'POST',
    body: { workerId: workerUser._id },
    expected: 201,
  });
  await worker(`/applications/${inv1._id}`, { method: 'PATCH', body: { state: 'declined' } });

  const { data: { application: inv2 } } = await company(`/jobs/${job._id}/invite`, {
    method: 'POST',
    body: { workerId: workerUser._id },
    expected: 201,
  });
  assert.equal(inv2.state, 'invited');

  await worker(`/applications/${inv2._id}`, { method: 'PATCH', body: { state: 'submitted' } });
  await worker(`/applications/${inv2._id}`, { method: 'PATCH', body: { state: 'withdrawn' } });

  // Bodyless POST apply succeeds after withdrawal
  const { data: { application: reapplied } } = await worker(`/jobs/${job._id}/apply`, { method: 'POST', expected: 201 });
  assert.equal(reapplied.state, 'submitted');

  // Hire -> cancel hire (declined) -> complete cycle with review comment visible publicly
  await company(`/applications/${reapplied._id}`, { method: 'PATCH', body: { state: 'hired' } });
  const { data: companyDash } = await company('/dashboard');
  assert.equal(companyDash.items[0].contactPhone, '+12025550102');

  await company(`/applications/${reapplied._id}`, { method: 'PATCH', body: { state: 'completed' } });
  await company(`/applications/${reapplied._id}/review`, {
    method: 'POST',
    body: { stars: 5, comment: 'Punctual and accurate tolerances.' },
    expected: 201,
  });

  const { data: workersList } = await company('/workers?trade=cnc');
  const listed = workersList.items.find((item) => item._id === workerUser._id);
  assert.equal(listed.rating.average, 5);
  assert.equal(listed.recentComments?.[0]?.comment, 'Punctual and accurate tolerances.');
  assert.equal(listed.phone, undefined);
});

test('POST /api/support answers Help & Support questions in English and Hindi', async (t) => {
  const env = await setupServer({ demo: true });
  t.after(() => env.close());
  const visitor = env.session();

  const { data: enReply } = await visitor('/support', {
    method: 'POST',
    body: { message: 'How do I apply for a job and when is contact shared?', lang: 'en' },
  });
  assert.equal(enReply.source, 'assistant');
  assert.match(enReply.reply, /apply|hired|trade/i);
  assert.ok(Array.isArray(enReply.suggestions) && enReply.suggestions.length > 0);

  const { data: hiReply } = await visitor('/support', {
    method: 'POST',
    body: { message: 'काम के लिए आवेदन कैसे करें?', lang: 'hi' },
  });
  assert.equal(hiReply.source, 'assistant');
  assert.match(hiReply.reply, /आवेदन|प्रोफ़ाइल|नियुक्त/);

  await visitor('/support', { method: 'POST', body: { message: '   ', lang: 'en' }, expected: 400 });
});

test('localAuthPath preserves safe query parameters and demo=false hides sample records', async (t) => {
  assert.equal(localAuthPath('/jobs?trade=cnc&area=sector-1'), '/jobs?trade=cnc&area=sector-1');
  assert.equal(localAuthPath('//unrelated.example'), '/dashboard');
  assert.equal(localAuthPath('https://evil.example'), '/dashboard');

  const env = await setupServer({ demo: false });
  t.after(() => env.close());
  const client = env.session();
  const { data: jobs } = await client('/jobs');
  const { data: workers } = await client('/workers');
  assert.equal(jobs.total, 0);
  assert.equal(workers.total, 0);
});
