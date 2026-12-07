import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { createGoogleAuth } from './google-auth.js';
import { ApiError, companyProfile, email, phone, short, workerProfile } from './validation.js';

const deriveKey = promisify(scrypt);
const sessionAge = 7 * 24 * 60 * 60 * 1000;
const cookieName = 'localsathi_session';
const publicUser = ({ _id, name, email, role, area, trade, experience, skills, available, phone }) => ({
  _id, name, email, role, area, trade, experience, skills, available, ...(phone ? { phone } : {}),
});
const digest = (token) => createHash('sha256').update(token).digest('hex');
const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
const newPassword = z.string().min(8).max(128);
const signupSchema = z.discriminatedUnion('role', [
  workerProfile.extend({ role: z.literal('worker'), email, password: newPassword }),
  companyProfile.extend({ role: z.literal('company'), email, password: newPassword }),
]);

async function passwordHash(password, salt) {
  return Buffer.from(await deriveKey(password, salt, 64));
}

function cleanSet(profile) {
  const $set = {};
  const $unset = {};
  for (const [key, value] of Object.entries(profile)) {
    if (value === undefined) $unset[key] = '';
    else $set[key] = value;
  }
  return Object.keys($unset).length ? { $set, $unset } : { $set };
}

export function createAuth(db, secure, google) {
  const users = db.collection('users');
  const jobs = db.collection('jobs');
  const sessions = db.collection('sessions');
  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure, path: '/' };
  const readCookie = (request) => request.headers.cookie?.match(/(?:^|;\s*)localsathi_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const router = Router();

  async function startSession(request, response, user) {
    const token = randomBytes(32).toString('hex');
    const previous = readCookie(request);
    if (previous) await sessions.deleteOne({ _id: digest(previous) });
    await sessions.insertOne({ _id: digest(token), userId: user._id, expiresAt: new Date(Date.now() + sessionAge) });
    response.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionAge });
  }

  async function requireUser(request, response, next) {
    const token = readCookie(request);
    const session = token && await sessions.findOne({ _id: digest(token), expiresAt: { $gt: new Date() } });
    request.user = session && await users.findOne({ _id: session.userId });
    if (!request.user) throw new ApiError(401, 'signInRequired');
    next();
  }

  const authenticateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'tooManyRequests' } });

  router.post('/register', authenticateLimit, async (request, response) => {
    const { password, ...rawProfile } = signupSchema.parse(request.body);
    const profile = Object.fromEntries(Object.entries(rawProfile).filter(([, value]) => value !== undefined));
    const salt = randomBytes(16).toString('hex');
    const hash = (await passwordHash(password, salt)).toString('hex');
    const user = { ...profile, _id: randomUUID(), salt, hash, joinedAt: new Date() };
    try {
      await users.insertOne(user);
    } catch (error) {
      if (error.code === 11000) throw new ApiError(409, 'emailInUse');
      throw error;
    }
    await startSession(request, response, user);
    response.status(201).json({ user: publicUser(user) });
  });

  router.post('/login', authenticateLimit, async (request, response) => {
    const { email, password } = loginSchema.parse(request.body);
    const user = await users.findOne({ email });
    const enteredHash = await passwordHash(password, user?.salt ?? '0'.repeat(32));
    const expectedHash = Buffer.from(user?.hash ?? '0'.repeat(128), 'hex');
    if (!timingSafeEqual(enteredHash, expectedHash) || !user?.hash) throw new ApiError(401, 'badCredentials');
    await startSession(request, response, user);
    response.json({ user: publicUser(user) });
  });

  router.use('/google', createGoogleAuth(db, { secure, provider: google, authenticateLimit, startSession, publicUser }));

  router.get('/me', requireUser, (request, response) => response.json({ user: publicUser(request.user) }));

  router.post('/logout', async (request, response) => {
    const token = readCookie(request);
    if (token) await sessions.deleteOne({ _id: digest(token) });
    response.clearCookie(cookieName, cookieOptions).status(204).end();
  });

  router.patch('/profile', requireUser, async (request, response) => {
    const isCompany = request.user.role === 'company';
    const profile = (isCompany ? companyProfile : workerProfile).parse(request.body);
    const user = await users.findOneAndUpdate({ _id: request.user._id }, cleanSet(profile), { returnDocument: 'after' });
    if (isCompany && profile.name !== request.user.name) {
      await jobs.updateMany({ employerId: request.user._id }, { $set: { company: user.name } });
    }
    response.json({ user: publicUser(user) });
  });

  return { router, requireUser };
}

export function allowRole(role) {
  return (request, response, next) => {
    if (request.user.role !== role) throw new ApiError(403, 'wrongRole');
    next();
  };
}
