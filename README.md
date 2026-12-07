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

## Contributing

The [contributor guide](CONTRIBUTING.md) explains how to find the relevant code and verify a change.

## License

The original LocalSathi source code and documentation in this repository are available under the [MIT License](LICENSE).

Files in `public/` are outside this license grant. The workshop photograph is by [Mikhail Nilov on Pexels](https://www.pexels.com/photo/a-machine-in-a-workshop-9242202/) and is subject to the [Pexels license](https://www.pexels.com/license/). The LocalSathi logo and support artwork are reserved. The Google sign-in mark belongs to Google. Dependencies are distributed under their respective licenses.
