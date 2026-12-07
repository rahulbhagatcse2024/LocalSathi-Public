import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../server/app.js';
import { connectDatabase } from '../server/database.js';
import { configuredGoogle } from '../server/google-auth.js';

test('Google sign-in binds a single-use callback to the browser and keeps password accounts separate', async (t) => {
  const database = await connectDatabase({ name: 'local_sathi_google_test', embedded: true, dbPath: null });
  const provider = {
    authorizationUrl({ state, nonce, challenge }) {
      assert.match(nonce, /^[A-Za-z0-9_-]{43}$/);
      assert.match(challenge, /^[A-Za-z0-9_-]{43}$/);
      return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ state });
    },
    async identity({ code, verifier }) {
      assert.match(verifier, /^[A-Za-z0-9_-]{43}$/);
      if (code === 'denied') throw new Error('Provider rejected code');
      return { subject: 'google-account-' + code, email: code + '@example.test', name: 'Sample Google User' };
    },
  };
  const server = createApp(database.db, { google: provider }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await database.close();
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = () => {
    const jar = new Map();
    return async (path, { method = 'GET', body, status = 200 } = {}) => {
      const cookie = [...jar].map(([name, value]) => name + '=' + value).join('; ');
      const headers = { ...(cookie && { cookie }), ...(body && { 'Content-Type': 'application/json' }) };
      const result = await fetch(origin + '/api/auth' + path, { redirect: 'manual', method, headers, body: body && JSON.stringify(body) });
      for (const header of result.headers.getSetCookie()) {
        const [pair] = header.split(';');
        const equals = pair.indexOf('=');
        jar.set(pair.slice(0, equals), pair.slice(equals + 1));
      }
      assert.equal(result.status, status, method + ' ' + path);
      return result;
    };
  };
  const begin = async (request, query = '') => {
    const response = await request('/google/start' + query, { status: 302 });
    return new URL(response.headers.get('location')).searchParams.get('state');
  };
  const callback = (request, state, code) => request('/google/callback?' + new URLSearchParams({ state, code }), { status: 302 });
  const applicant = browser();
  const stranger = browser();
  assert.deepEqual(await (await applicant('/google')).json(), { enabled: true, profile: null });
  const state = await begin(applicant, '?mode=register&role=company&next=%2Fpost-job');
  assert.match((await callback(stranger, state, 'worker')).headers.get('location'), /googleSignInFailed/);
  const pendingRedirect = new URL((await callback(applicant, state, 'worker')).headers.get('location'), origin);
  assert.equal(pendingRedirect.pathname, '/register');
  assert.equal(pendingRedirect.searchParams.get('role'), 'company');
  assert.equal(pendingRedirect.searchParams.get('next'), '/post-job');
  assert.match((await callback(applicant, state, 'worker')).headers.get('location'), /googleSignInFailed/);
  assert.equal((await (await applicant('/google')).json()).profile.email, 'worker@example.test');
  await applicant('/me', { status: 401 });
  const signup = { role: 'company', name: 'Local Test Workshop', area: 'sector-1', email: 'ignored@example.test' };
  const { user } = await (await applicant('/google/register', { method: 'POST', body: signup, status: 201 })).json();
  assert.equal(user.email, 'worker@example.test');
  assert.equal(user.role, 'company');
  assert.equal((await (await applicant('/me')).json()).user._id, user._id);
  await applicant('/google/register', { method: 'POST', body: signup, status: 401 });
  await applicant('/login', { method: 'POST', body: { email: user.email, password: 'irrelevant' }, status: 401 });

  const returning = browser();
  const nextState = await begin(returning, '?next=%2F%2Funrelated.example');
  assert.match((await callback(returning, nextState, 'worker')).headers.get('location'), /\/dashboard$/);
  assert.equal((await (await returning('/me')).json()).user._id, user._id);

  const existing = browser();
  const credentials = { email: 'existing@example.test', password: 'example-passphrase' };
  await existing('/register', { method: 'POST', body: { ...signup, ...credentials }, status: 201 });
  const existingState = await begin(stranger);
  assert.match((await callback(stranger, existingState, 'existing')).headers.get('location'), /googleEmailInUse/);
  await stranger('/me', { status: 401 });
  const localLogin = await stranger('/login', { method: 'POST', body: credentials });
  assert.equal((await localLogin.json()).user.email, credentials.email);
});

test('Google configuration generates an authorization-code request with PKCE and a nonce', () => {
  assert.equal(configuredGoogle({}), null);
  const redirectUri = 'http://127.0.0.1:5173/api/auth/google/callback';
  assert.equal(configuredGoogle({ GOOGLE_REDIRECT_URI: redirectUri }), null);
  assert.throws(() => configuredGoogle({ GOOGLE_CLIENT_ID: 'local-test.apps.googleusercontent.com', GOOGLE_REDIRECT_URI: redirectUri }), /Set all three/);
  const config = {
    GOOGLE_CLIENT_ID: 'local-test.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: 'test-secret',
    GOOGLE_REDIRECT_URI: redirectUri,
  };
  const changedOrigin = { ...config, GOOGLE_REDIRECT_URI: 'http://example.test/api/auth/google/callback' };
  assert.throws(() => configuredGoogle(changedOrigin), /HTTPS or loopback HTTP/);

  const provider = configuredGoogle(config);
  const url = new URL(provider.authorizationUrl({ state: 'browser-state', nonce: 'oidc-nonce', challenge: 'pkce-challenge' }));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('redirect_uri'), redirectUri);
  assert.equal(url.searchParams.get('state'), 'browser-state');
  assert.equal(url.searchParams.get('nonce'), 'oidc-nonce');
  assert.equal(url.searchParams.get('code_challenge'), 'pkce-challenge');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.has('client_secret'), false);
});
