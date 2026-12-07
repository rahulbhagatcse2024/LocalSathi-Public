import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { MongoClient } from 'mongodb';
import { seedDemo } from './seed.js';

const defaultDbPath = resolve(import.meta.dirname, '..', '.local', 'mongodb');

export async function connectDatabase({ uri, name, demo, embedded, dbPath = defaultDbPath }) {
  if (!uri && !embedded) throw new Error('Set MONGODB_URI to start the production server.');

  let local;
  let client;
  try {
    if (!uri) {
      const { MongoMemoryServer } = await import('mongodb-memory-server-core');
      if (dbPath) await mkdir(dbPath, { recursive: true });
      local = await MongoMemoryServer.create({ instance: { dbPath: dbPath ?? undefined, ip: '127.0.0.1', storageEngine: 'wiredTiger' } });
      uri = local.getUri();
    }
    client = await new MongoClient(uri, { serverSelectionTimeoutMS: 8000 }).connect();
    const db = client.db(name);
    await Promise.all([
      db.collection('users').createIndex({ email: 1 }, { unique: true, sparse: true }),
      db.collection('users').createIndex({ googleSubject: 1 }, { unique: true, sparse: true }),
      db.collection('googleAuth').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('users').createIndex({ role: 1, available: 1, trade: 1, area: 1 }),
      db.collection('jobs').createIndex({ open: 1, postedAt: -1 }),
      db.collection('jobs').createIndex({ employerId: 1, postedAt: -1 }),
      db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('applications').createIndex({ jobId: 1, workerId: 1 }, { unique: true }),
      db.collection('applications').createIndex({ workerId: 1, updatedAt: -1 }),
      db.collection('applications').createIndex({ employerId: 1, updatedAt: -1 }),
    ]);
    if (demo) await seedDemo(db);
    return { db, close: async () => { await client.close(); await local?.stop(); } };
  } catch (error) {
    await client?.close();
    await local?.stop();
    throw error;
  }
}
