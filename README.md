# Employee360

**A full-stack employee management application bringing employee records, tasks, leave requests, groups, messages, and notifications together.**

Employee360 combines a React dashboard with an Express API and MongoDB. Employees can manage their work and profiles, while administrators, HR, and managers have access to additional role-specific workflows.

---

## At a Glance

| Area | Details |
| --- | --- |
| Architecture | React single-page application, Express REST API, MongoDB |
| Frontend | React, Vite, React Router, Tailwind CSS, Axios, Recharts |
| Backend | Node.js, Express, Mongoose |
| Authentication | JWT bearer tokens and bcrypt password hashing |
| Roles | Employee, Manager, HR, Admin |
| Deployment | Separate static frontend, Node.js API, and MongoDB service |

---

## Why Employee360

Employee information and everyday workflows can be scattered across multiple tools. Employee360 brings common activities into one place, with role checks for administrative workflows.

---

## Core Capabilities

- **Accounts and profiles:** Register, sign in, and update a profile. Administrators can review role requests and manage user roles.
- **Employee records and dashboard:** View workplace information and manage employee records with role-restricted access.
- **Tasks and leave:** Track tasks and progress, submit leave requests, and review requests.
- **Groups, messages, and notifications:** Collaborate in groups, exchange messages, and review notifications.

---

## System Architecture

```mermaid
flowchart LR
    Browser[React frontend] -->|JSON API| API[Express API]
    API -->|Mongoose| DB[(MongoDB)]
```

The frontend renders the interface and sends requests through Axios. Express routes authenticate requests and apply role checks; Mongoose models define the data stored in MongoDB.

---

## Repository Structure

```text
Employee360/
├── README.md
├── backend/
│   ├── config/       # Database connection
│   ├── controllers/  # Authentication and profile handlers
│   ├── middleware/   # Authentication and authorization
│   ├── models/       # Mongoose models
│   ├── routes/       # API endpoints
│   ├── .env.example
│   ├── seed.js       # Demo data
│   └── server.js
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/
    │   ├── layouts/
    │   ├── pages/
    │   └── services/ # Axios API client
    └── .env.example
```

---

## How the System Works

### Authentication Flow

1. A user submits an email and password.
2. The API checks the password hash and issues a signed JWT for a valid login.
3. The frontend stores the token in browser local storage and adds it to API requests.
4. Backend middleware verifies the token and checks roles on restricted routes.

### Everyday Workflows

The frontend requests dashboard data and lets users work with tasks, leave, groups, messages, and notifications. The API processes those requests and persists records in MongoDB.

---

## API Design

All route groups are mounted under `/api`.

| Route group | Purpose |
| --- | --- |
| `/auth` | Registration, login, profile, and user administration |
| `/employees` | Employee records |
| `/dashboard` | Dashboard data |
| `/leaves` | Leave requests |
| `/tasks` | Tasks, status, and progress |
| `/groups` | Groups and membership |
| `/messages` | Contacts and conversations |
| `/notifications` | Notifications and read status |

---

## Data Model and Persistence

MongoDB stores users, employees, tasks, task groups, leave requests, messages, and notifications. Their schemas are defined in `backend/models/`.

---

## Authentication and Authorization

The application supports `Employee`, `Manager`, `HR`, and `Admin` roles. The backend verifies tokens and checks roles on restricted endpoints. The frontend also protects routes; API checks remain essential for access control.

---

## Security Design

Passwords are hashed with bcrypt. Keep `JWT_SECRET` and the MongoDB connection string in the backend environment and out of Git. Set `CLIENT_ORIGIN` to the frontend's exact origin. Tokens are stored in local storage, making frontend cross-site scripting protection important. Review authorization and production security requirements before using real employee data.

---

## Frontend Architecture

React Router maps pages to the application layout. Protected routes control access to signed-in pages, and the Axios client attaches the token to requests. Vite builds static files; the host needs an SPA fallback for direct navigation to routes.

---

## Backend Architecture

`server.js` configures CORS, JSON parsing, route groups, and error handling. The API connects to MongoDB before listening. Routes use Mongoose models, with authentication logic in the auth controller and middleware.

---

## Key Engineering Decisions

| Decision | Implication |
| --- | --- |
| Separate frontend and API | Each can be deployed independently; URLs and CORS need configuration. |
| JWT bearer authentication | API requests carry a token; the client must protect it. |
| MongoDB with Mongoose | Application records use schemas defined in the backend. |

---

## Engineering Challenges and Limitations

Deployment requires a reachable database, a public API URL in the frontend build, and a matching allowed frontend origin. Role-based workflows need end-to-end testing for each account type. There is currently no automated test suite or deployment configuration in the repository.

---

## Scalability and Reliability

The API connects to MongoDB at startup and exits if the connection fails. Production capacity, database indexes, backups, monitoring, and recovery should be assessed against actual usage; no load-test results are provided.

---

## Testing Strategy

The frontend provides lint and production build checks:

```sh
cd frontend
npm run lint
npm run build
```

There are no automated application tests currently. Before release, manually exercise login, role access, tasks, leave, groups, messages, and notifications against a test database.

---

## Local Development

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

---

## Deployment and Infrastructure

GitHub hosts the source; the Express API needs a Node.js host and a reachable MongoDB database. Configure the backend host with `MONGO_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN` (the exact public frontend origin, without a trailing slash). The host can supply `PORT`; start with `npm start` from `backend`.

On a static frontend host, use `frontend` as the project directory, `npm ci` to install, `npm run build` to build, and `dist` as the output directory. Set `VITE_API_URL` to the public HTTPS backend URL followed by `/api` before building. Configure the host to serve `index.html` for client-side routes. If hosting under a URL subpath, the Vite base path and router configuration also need adjustment.

Keep `.env` files and credentials out of Git. Never run `backend/seed.js` against a production database: it creates demo accounts with a shared password and may alter data.

---

## Configuration Reference

| Variable | Location | Purpose |
| --- | --- | --- |
| `PORT` | Backend | API port; defaults to `5000` |
| `MONGO_URI` | Backend | MongoDB connection string |
| `JWT_SECRET` | Backend | Secret used to sign and verify tokens |
| `CLIENT_ORIGIN` | Backend | Allowed browser origin; defaults to `http://localhost:5173` |
| `VITE_API_URL` | Frontend | API base URL including `/api`; set at build time |
