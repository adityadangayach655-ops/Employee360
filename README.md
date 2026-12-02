# Employee360

Employee360 is a React/Vite frontend with an Express API and MongoDB database.

## Local setup

Install Node.js compatible with the Vite version in `frontend/package.json`, and provide a MongoDB database. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` and a strong, unique `JWT_SECRET`. Optionally copy `frontend/.env.example` to `frontend/.env` to override the API URL.

In separate terminals:

```sh
cd backend
npm ci
npm run dev
```

```sh
cd frontend
npm ci
npm run dev
```

The frontend defaults to http://localhost:5173 and the API to http://localhost:5000.

## Deployment

GitHub hosts the source; the Express API needs a Node.js host and a reachable MongoDB database. Configure the backend host with `MONGO_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN` (the exact public frontend origin, without a trailing slash). The host can supply `PORT`; start with `npm start` from `backend`.

On a static frontend host, use `frontend` as the project directory, `npm ci` to install, `npm run build` to build, and `dist` as the output directory. Set `VITE_API_URL` to the public HTTPS backend URL followed by `/api` before building. Configure the host to serve `index.html` for client-side routes. If hosting under a URL subpath, the Vite base path and router configuration also need adjustment.

Keep `.env` files and credentials out of Git. Never run `backend/seed.js` against a production database: it creates demo accounts with a shared password and may alter data.
