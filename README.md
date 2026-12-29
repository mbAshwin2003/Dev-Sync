# DevSync

DevSync is a full-stack platform designed to connect developers with suitable project partners. Users can create developer profiles, list their tech stacks, post project ideas, and find peers with matching skill sets.

## Repository Structure

```text
devsync/
├── backend/
│   ├── config/             # DB and passport configurations
│   ├── controllers/        # Request handling logic
│   ├── models/             # Mongoose schemas (Developer, Project)
│   ├── routes/             # Express API endpoints
│   ├── middleware/         # JWT auth & validation guards
│   └── server.js           # App entry point
├── frontend/
│   ├── public/             # Static assets
│   └── src/
│       ├── assets/         # Images and icons
│       ├── components/     # Reusable UI (Navbar, Card, SearchBar)
│       ├── context/        # Global state (Auth/Theme)
│       ├── pages/          # Dashboard, Profile, FindPartners
│       ├── App.jsx         # App routing
│       └── main.jsx        # React DOM render
├── .gitignore              # Hides node_modules and env files
├── README.md               # Setup guide and project overview
└── package.json            # Root dependency manager
```

## Getting Started

### Prerequisites

- Node.js (v16.0.0 or higher recommended)
- MongoDB (running locally or a remote MongoDB Atlas URI)

### Quick Start (Dev Environment)

1. Clone or navigate to the repository directory.
2. Install all dependencies for both frontend and backend projects from the root:
   ```bash
   npm run install-all
   ```
3. Configure environment variables:
   - In `backend/.env`:
     ```env
     PORT=5000
     MONGO_URI=mongodb://localhost:27017/devsync
     JWT_SECRET=supersecretjwtkeydevsync
     GOOGLE_CLIENT_ID=your_google_oauth_client_id_here.apps.googleusercontent.com
     ```
   - In `frontend/.env`:
     ```env
     VITE_API_URL=http://localhost:5000/api
     VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id_here.apps.googleusercontent.com
     ```
4. Start both the backend and frontend development servers concurrently:
   ```bash
   npm run dev
   ```

The frontend runs on [http://localhost:5173](http://localhost:5173) and the backend API runs on [http://localhost:5000](http://localhost:5000).

## Google OAuth 2.0 Setup

DevSync supports Single Sign-On with Google using Google Identity Services:

1. Visit [Google Cloud Console - Credentials](https://console.cloud.google.com/apis/credentials).
2. Configure the **OAuth consent screen** (User Type: External, specify App Name and Developer Contact).
3. Create Credentials &rarr; **OAuth client ID** &rarr; Application type: **Web application**.
4. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5173` (for local development)
   - Your production domain (e.g., `https://your-domain.vercel.app`)
5. Copy the generated **Client ID** and paste it into:
   - `backend/.env` as `GOOGLE_CLIENT_ID`
   - `frontend/.env` as `VITE_GOOGLE_CLIENT_ID`
6. *(Optional)* If testing without Google credentials, click the **"Continue with Google"** button on the Sign-In page to use the built-in **Demo Google Account** mode.


## GitHub Integration (OAuth 2.0, Repos, PRs, Issues & Webhooks)

DevSync integrates with the real GitHub REST API for repository linking, commit history, pull requests, Kanban task ↔ GitHub Issue synchronization, and HMAC-SHA256 verified webhooks pushed live over Socket.io.

### 1. Create a GitHub OAuth App
1. Go to **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set:
   - **Homepage URL**: `http://localhost:5173` (or your deployed frontend URL)
   - **Authorization callback URL**: `http://localhost:5000/api/github/callback` (or your deployed backend URL + `/api/github/callback`)
3. Copy the **Client ID** and generate a **Client Secret**.

### 2. Backend Environment Variables (`backend/.env`)
```env
FRONTEND_URL=http://localhost:5173
GITHUB_CLIENT_ID=your_github_oauth_client_id
GITHUB_CLIENT_SECRET=your_github_oauth_client_secret
GITHUB_CALLBACK_URL=http://localhost:5000/api/github/callback
GITHUB_TOKEN_SECRET=replace_with_a_strong_32_byte_random_secret
GITHUB_STATE_SECRET=replace_with_another_strong_random_secret
GITHUB_WEBHOOK_SECRET=replace_with_your_github_webhook_secret
```
- Access tokens are encrypted at rest with **AES-256-GCM** (`GITHUB_TOKEN_SECRET`) and are never returned to the frontend.
- Requested OAuth scopes are minimal: `read:user repo`.

### 3. Configure GitHub Webhooks
1. On your linked repository, open **Settings → Webhooks → Add webhook**.
2. Set:
   - **Payload URL**: `https://<your-backend-domain>/api/github/webhooks`
   - **Content type**: `application/json`
   - **Secret**: same value as `GITHUB_WEBHOOK_SECRET`
3. Select events: **Pushes**, **Pull requests**, and **Issues**.
4. DevSync verifies `X-Hub-Signature-256` against the raw request body, deduplicates `X-GitHub-Delivery` IDs, updates linked Kanban tasks automatically on issue close/reopen, and broadcasts live updates via Socket.io.

### 4. API Endpoints Summary
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/github/status` | Check OAuth connection status & profile (no token exposed) |
| `GET` | `/api/github/auth` | Start GitHub OAuth 2.0 flow with signed CSRF `state` |
| `GET` | `/api/github/callback` | Exchange code, encrypt & store token, redirect back |
| `DELETE` | `/api/github/disconnect` | Disconnect and remove stored GitHub token |
| `GET` | `/api/github/repositories` | List accessible public & private repositories |
| `POST` | `/api/github/connect` | Link a GitHub repository to a DevSync project |
| `GET` / `DELETE` | `/api/github/projects/:projectId/link` | Get or unlink repository for a project |
| `GET` | `/api/github/commits/:repoId` | Fetch recent commits & team member annotations |
| `GET` | `/api/github/pull-requests/:repoId` | Fetch Open / Closed / Merged PRs with branch & reviewer info |
| `GET` | `/api/github/issues/:repoId` | Fetch GitHub issues (excluding PRs) |
| `POST` | `/api/github/issues` | Create a GitHub issue (optionally synced to Kanban) |
| `GET` / `POST` | `/api/github/projects/:projectId/tasks` | List or create native DevSync Kanban tasks |
| `POST` | `/api/github/projects/:projectId/tasks/import-issue` | Import a GitHub issue as a Kanban task (deduped) |
| `POST` | `/api/github/projects/:projectId/tasks/:taskId/link-issue` | Link an existing task to a GitHub issue |
| `PATCH` / `DELETE` | `/api/github/projects/:projectId/tasks/:taskId` | Update/delete task (syncs status back to GitHub issue) |
| `GET` | `/api/github/projects/:projectId/activity` | Fetch webhook activity feed |
| `POST` | `/api/github/webhooks` | Receive & verify GitHub webhooks |
