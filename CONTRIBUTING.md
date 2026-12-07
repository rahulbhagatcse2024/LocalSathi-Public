# Contributing to LocalSathi

LocalSathi is a Hindi and English marketplace for skilled workers and employers in and around Pithampur, Madhya Pradesh.

## Run the project locally

Install Node.js 22.12 or newer, then run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the address that Vite prints, normally `http://127.0.0.1:5173`. The API listens on port 4100 by default. To check the connection from Vite to the API, open `/api/health` at the same address. A default local run returns `{"ok":true,"demo":true}`.

The default setup starts an embedded MongoDB instance and loads fictional jobs and worker records. The first run may download MongoDB. See [the README](README.md#run-locally) and [the environment example](.env.example) for optional settings. Use fictional data in bug reports and screenshots.

## Find the code

| Area | Start here |
| --- | --- |
| Routes, layout and language selection | [`src/main.jsx`](src/main.jsx) |
| Job and worker search | [`src/browse.jsx`](src/browse.jsx) |
| English and Hindi interface text | [`src/strings.js`](src/strings.js) |
| API client and routes | [`src/client.js`](src/client.js), [`server/app.js`](server/app.js) |
| Hiring and application logic | [`server/marketplace.js`](server/marketplace.js) |
| Shared trades, locations and statuses | [`shared/catalog.js`](shared/catalog.js) |
| Worker and employer hiring integration test | [`test/marketplace.test.js`](test/marketplace.test.js) |

## Verify a change

```sh
npm test
npm run build
```

GitHub Actions runs these checks on pull requests targeting `main` and after updates to `main`.

For interface changes, check the affected flow in Hindi and English. For hiring changes, check the relevant steps as both a worker and an employer. A pull request description should explain the problem, summarize the change and list the checks run. For a bug report, include the steps to reproduce it, the expected result and the result you saw.
