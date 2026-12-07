import { createApp } from './app.js';
import { connectDatabase } from './database.js';
import { configuredGoogle } from './google-auth.js';

const production = process.env.NODE_ENV === 'production';
const demo = process.env.DEMO_DATA ? process.env.DEMO_DATA === 'true' : !production;
const port = Number(process.env.PORT || 4100);
const google = configuredGoogle(process.env);

const database = await connectDatabase({
  uri: process.env.MONGODB_URI,
  name: process.env.MONGODB_DATABASE || 'local_sathi',
  demo,
  embedded: !production,
});

const server = createApp(database.db, { secure: production, demo, google }).listen(port, process.env.HOST || '127.0.0.1', () => {
  console.log(`LocalSathi is listening on http://127.0.0.1:${port}`);
});

server.on('error', async (error) => {
  console.error(error);
  await database.close();
  process.exitCode = 1;
});

let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    server.close(() => database.close());
  });
}
