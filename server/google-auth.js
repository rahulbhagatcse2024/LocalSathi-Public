import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { localAuthPath } from '../shared/auth-path.js';
import { ApiError, area, companyProfile, email, short, workerProfile } from './validation.js';

const stateAge = 10 * 60 * 1000;
const profileAge = 20 * 60 * 1000;
const stateCookie = 'localsathi_google_state';
const profileCookie = 'localsathi_google_profile';
const callbackPath = '/api/auth/google/callback';
const token = () => randomBytes(32).toString('base64url');
const digest = (value, encoding = 'hex') => createHash('sha256').update(value).digest(encoding);
const expires = (age) => new Date(Date.now() + age);
const profileInput = z.discriminatedUnion('role', [
  workerProfile.extend({ role: z.literal('worker') }),
  companyProfile.extend({ role: z.literal('company') }),
]);

export function configuredGoogle(env) {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: secret, GOOGLE_REDIRECT_URI: redirectUri } = env;
  if (!clientId && !secret) return null;
  if (!clientId || !secret || !redirectUri) throw new Error('Set all three Google sign-in variables in .env.');
  const url = new URL(redirectUri);
  const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((!localHttp && url.protocol !== 'https:') || url.pathname !== callbackPath || url.search || url.hash || url.username || url.password) {
    throw new Error('GOOGLE_REDIRECT_URI must point to /api/auth/google/callback over HTTPS or loopback HTTP.');
  }

  const client = new OAuth2Client(clientId, secret, redirectUri);
  return {
    authorizationUrl({ state, nonce, challenge }) {
      return client.generateAuthUrl({
        scope: ['openid', 'email', 'profile'], prompt: 'select_account', state, nonce,
        code_challenge: challenge, code_challenge_method: CodeChallengeMethod.S256,
      });
    },
    async identity({ code, verifier, nonce }) {
      const { tokens } = await client.getToken({ code, codeVerifier: verifier });
      if (!tokens.id_token) throw new Error('Google returned no ID token.');
      const verified = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
      const payload = verified.getPayload();
      if (!payload?.sub || payload.nonce !== nonce || payload.email_verified !== true) throw new Error('Google identity verification failed.');
      return {
        subject: payload.sub,
        email: email.parse(payload.email),
        name: typeof payload.name === 'string' ? payload.name.slice(0, 100) : '',
      };
    },
  };
}

export function createGoogleAuth(db, { secure, provider, authenticateLimit, startSession, publicUser }) {
  const router = Router();
  const tickets = db.collection('googleAuth');
  const users = db.collection('users');
  const cookieOptions = { httpOnly: true, secure, sameSite: 'lax', path: '/api/auth/google' };
  const cookieToken = (request, name) => request.headers.cookie?.match(new RegExp('(?:^|;\\s*)' + name + '=([A-Za-z0-9_-]{43})(?:;|$)'))?.[1];
  const activeTicket = (value, kind) => ({ _id: digest(value), kind, expiresAt: { $gt: new Date() } });
  const pendingProfile = (request) => {
    const value = cookieToken(request, profileCookie);
    return value && tickets.findOne(activeTicket(value, 'profile'));
  };

  router.use((request, response, next) => {
    response.set('Referrer-Policy', 'no-referrer');
    next();
  });

  router.get('/', async (request, response) => {
    const profile = provider && await pendingProfile(request);
    response.json({ enabled: Boolean(provider), profile: profile ? { email: profile.email, name: profile.name } : null });
  });

  router.get('/start', authenticateLimit, async (request, response) => {
    if (!provider) return response.redirect('/sign-in?googleError=googleUnavailable');
    const state = token();
    const verifier = token();
    const nonce = token();
    const mode = request.query.mode === 'register' ? 'register' : 'sign-in';
    const role = request.query.role === 'company' ? 'company' : 'worker';
    const next = localAuthPath(request.query.next);
    await tickets.insertOne({ _id: digest(state), kind: 'state', verifier, nonce, mode, role, next, expiresAt: expires(stateAge) });
    response.cookie(stateCookie, state, { ...cookieOptions, maxAge: stateAge });
    response.redirect(provider.authorizationUrl({ state, nonce, challenge: digest(verifier, 'base64url') }));
  });

  router.get('/callback', authenticateLimit, async (request, response) => {
    const state = cookieToken(request, stateCookie);
    if (!provider || !state || state !== request.query.state) return response.redirect('/sign-in?googleError=googleSignInFailed');
    response.clearCookie(stateCookie, cookieOptions);
    const attempt = await tickets.findOneAndDelete(activeTicket(state, 'state'));
    if (!attempt) return response.redirect('/sign-in?googleError=googleSignInFailed');

    const onward = { role: attempt.role, next: attempt.next };
    const errorPage = (error, mode = attempt.mode) => response.redirect('/' + mode + '?' + new URLSearchParams({ ...onward, googleError: error }));
    const code = request.query.code;
    if (typeof code !== 'string' || !code || code.length > 2048) return errorPage('googleSignInFailed');
    let identity;
    try {
      identity = await provider.identity({ code, verifier: attempt.verifier, nonce: attempt.nonce });
    } catch {
      return errorPage('googleSignInFailed');
    }

    const existing = await users.findOne({ googleSubject: identity.subject });
    if (existing) {
      await startSession(request, response, existing);
      return response.redirect(attempt.next);
    }
    if (await users.findOne({ email: identity.email })) return errorPage('googleEmailInUse', 'sign-in');

    const ticket = token();
    await tickets.insertOne({ ...identity, _id: digest(ticket), kind: 'profile', expiresAt: expires(profileAge) });
    response.cookie(profileCookie, ticket, { ...cookieOptions, maxAge: profileAge });
    response.redirect('/register?' + new URLSearchParams({ ...onward, google: '1' }));
  });

  router.post('/register', authenticateLimit, async (request, response) => {
    const pending = provider && await pendingProfile(request);
    if (!pending) throw new ApiError(401, 'googleSessionExpired');
    const rawProfile = profileInput.parse(request.body);
    const profile = Object.fromEntries(Object.entries(rawProfile).filter(([, value]) => value !== undefined));
    const user = { ...profile, _id: randomUUID(), email: pending.email, googleSubject: pending.subject, joinedAt: new Date() };
    try {
      await users.insertOne(user);
    } catch (error) {
      if (error.code === 11000) throw new ApiError(409, 'googleEmailInUse');
      throw error;
    }
    await tickets.deleteOne({ _id: pending._id });
    response.clearCookie(profileCookie, cookieOptions);
    await startSession(request, response, user);
    response.status(201).json({ user: publicUser(user) });
  });

  return router;
}
