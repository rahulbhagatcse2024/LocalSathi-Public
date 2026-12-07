# Local Sathi

Local Sathi is an English and Hindi marketplace for skilled workers and employers in and around Pithampur, Madhya Pradesh. Workers can find jobs and track applications. Employers can post openings, find workers by trade, and manage applications and invitations.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the address printed by Vite, normally `http://127.0.0.1:5173`. The API starts on port 4100. With the default development settings, the API starts a local MongoDB instance and loads fictional job and worker records. The first run may download the MongoDB binary.

Use `.env.example` as a reference for optional local settings. Set `DEMO_DATA=false` in your local `.env` to skip sample records. Google sign-in and external support are optional.

```sh
npm test
npm run build
```

Workshop photograph by [Mikhail Nilov on Pexels](https://www.pexels.com/photo/a-machine-in-a-workshop-9242202/).
