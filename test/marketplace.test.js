import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../server/app.js';
import { connectDatabase } from '../server/database.js';

test('workers and employers can complete a hiring cycle without exposing private contact details', async (t) => {
  const database = await connectDatabase({ name: 'local_sathi_test', demo: true, embedded: true, dbPath: null });
  t.after(() => database.close());
  const server = createApp(database.db, { demo: true }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const url = `http://127.0.0.1:${server.address().port}/api`;
  const session = () => {
    let cookie;
    return async (path, { method = 'GET', body = {}, expected = 200 } = {}) => {
      const response = await fetch(`${url}${path}`, {
        method, headers: { ...(cookie && { cookie }), ...(method !== 'GET' && { 'Content-Type': 'application/json' }) },
        body: method !== 'GET' ? JSON.stringify(body) : undefined,
      });
      cookie = response.headers.get('set-cookie')?.split(';')[0] || cookie;
      const data = response.status === 204 ? null : await response.json();
      assert.ok([expected].flat().includes(response.status), `${method} ${path} returned ${response.status} ${JSON.stringify(data)}`);
      return data;
    };
  };
  const browse = session();
  const company = session();
  const otherCompany = session();
  const worker = session();
  const secondWorker = session();
  const password = 'sandbox-example-pass';
  const workerInput = { name: 'Test Operator', email: 'operator@example.test', password, role: 'worker', area: 'sector-1', trade: 'cnc', experience: 4, skills: ['Fanuc'], available: true };
  const companyInput = { name: 'Test Workshop', email: 'workshop@example.test', password, role: 'company', area: 'sector-1' };
  const vacancy = { title: 'CNC Operator Test Job', trade: 'cnc', area: 'sector-1', type: 'daily-shift', experience: 3, payMin: 900, payMax: 1200, skills: ['Fanuc'], urgent: false, description: 'Run a CNC machine during the day shift.' };
  const register = (request, body) => request('/auth/register', { method: 'POST', body, expected: 201 });

  const { user: applicant } = await register(worker, workerInput);
  const { user: invitee } = await register(secondWorker, { ...workerInput, name: 'Second Operator', email: 'second@example.test' });
  await register(company, companyInput);
  await register(otherCompany, { ...companyInput, email: 'other@example.test' });
  await worker('/jobs', { method: 'POST', body: vacancy, expected: 403 });
  await worker('/jobs/demo-job-1/apply', { method: 'POST', expected: 409 });

  const { job } = await company('/jobs', { method: 'POST', body: vacancy, expected: 201 });
  assert.equal((await browse('/jobs?trade=cnc&experience=2')).items.some((item) => item._id === job._id), false);
  assert.equal((await browse('/jobs?query=%E0%A4%B8%E0%A5%80%E0%A4%8F%E0%A4%A8%E0%A4%B8%E0%A5%80')).items.some((item) => item._id === job._id), true);
  assert.equal((await browse('/updates')).items[0]._id, job._id);
  await browse(`/jobs/${job._id}/apply`, { method: 'POST', expected: 401 });

  const apply = () => worker(`/jobs/${job._id}/apply`, { method: 'POST', expected: [201, 409] });
  const attempts = await Promise.all([apply(), apply()]);
  const application = attempts.find((attempt) => attempt.application)?.application;
  assert.ok(application, 'one application is created');
  assert.equal(attempts.filter((attempt) => attempt.error === 'alreadyApplied').length, 1);
  const applicationPath = `/applications/${application._id}`;
  assert.equal((await company('/dashboard')).items[0].contact, undefined);
  await otherCompany(applicationPath, { method: 'PATCH', body: { state: 'hired' }, expected: 404 });
  await company(`${applicationPath}/review`, { method: 'POST', body: { stars: 5, comment: '' }, expected: 409 });
  await company(applicationPath, { method: 'PATCH', body: { state: 'hired' } });
  assert.equal((await company('/dashboard')).items[0].contact, workerInput.email);
  assert.equal((await worker('/dashboard')).items[0].contact, companyInput.email);
  await company(applicationPath, { method: 'PATCH', body: { state: 'completed' } });
  await company(`${applicationPath}/review`, { method: 'POST', body: { stars: 5, comment: 'Good work' }, expected: 201 });
  await company(`${applicationPath}/review`, { method: 'POST', body: { stars: 4, comment: '' }, expected: 409 });

  const directory = await browse('/workers?area=sector-1&trade=cnc&experience=4');
  const rated = directory.items.find((item) => item._id === applicant._id);
  assert.deepEqual(rated.rating, { average: 5, count: 1 });
  assert.equal(rated.email, undefined);
  assert.ok(directory.trades.find((item) => item._id === 'cnc').total >= 2);

  const { application: invitation } = await company(`/jobs/${job._id}/invite`, { method: 'POST', body: { workerId: invitee._id }, expected: 201 });
  assert.equal((await secondWorker('/dashboard')).items[0].state, 'invited');
  const accepted = await secondWorker(`/applications/${invitation._id}`, { method: 'PATCH', body: { state: 'submitted' } });
  assert.equal(accepted.application.state, 'submitted');

  await worker('/auth/profile', { method: 'PATCH', body: { ...workerInput, available: false } });
  assert.equal((await browse('/workers?area=sector-1&trade=cnc')).items.some((item) => item._id === applicant._id), false);
  await company(`/jobs/${job._id}`, { method: 'PATCH', body: { open: false } });
  assert.equal((await browse('/jobs')).items.some((item) => item._id === job._id), false);
});
