# TaskFlow — Full-Stack Task Management Web Application

[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2014-black?style=flat&logo=next.js)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/Backend-NestJS%2010-red?style=flat&logo=nestjs)](https://nestjs.io/)
[![Prisma](https://img.shields.io/badge/ORM-Prisma%205-2D3748?style=flat&logo=prisma)](https://www.prisma.io/)
[![MySQL](https://img.shields.io/badge/Database-MySQL%208.0-4479A1?style=flat&logo=mysql)](https://www.mysql.com/)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript%20Strict-3178C6?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS-38B2AC?style=flat&logo=tailwind-css)](https://tailwindcss.com/)

TaskFlow is a full-stack web app for managing personal tasks, deadlines, and progress.

## What you can do

| Feature | Where to find it |
|---|---|
| **Calendar** | In **My Tasks**, switch between List, Board, and Calendar. Pick a calendar day to create a task with that due date, or drag a task onto another day to reschedule it. |
| **Settings and tags** | At `/settings`, change your display name or password, edit tag names and colors, check usage counts, and delete tags. Changing your password signs you out. |
| **Notifications** | The navbar bell shows assignments, project comments, and deadline reminders. With Redis and SMTP configured, TaskFlow also emails new assignments and sends deadline reminders 24 hours before a personal or assigned task is due. |
| **Activity and notes** | In task details, see changes to status and priority, completed checklist items, and progress notes. |
| **Bulk actions and export** | Select tasks on the current List page to move or delete them. CSV and JSON exports include all tasks matching the active filters, across pages. |
| **Recurring tasks** | Choose Daily, Weekly, or Monthly when creating or editing a task. Moving it to Done creates its next occurrence. |
| **Dashboard analytics** | See task counts by priority and tag, plus seven days of recorded completions. |
| **Focus timer** | Select **Start Focus** in task details to begin a 25-minute focus period followed by a 5-minute break. The timer stays visible as you navigate the workspace. |
| **Workspaces and projects** | Open **Workspaces** to create a workspace or join through an invitation. Each project has its own task views, assignees, and a member progress table. **My Tasks** contains your personal tasks. |

Workspace owners create projects and manage membership. Under **Members**, enter the recipient's email and select **Send invitation**. The recipient opens the emailed link, signs in or registers with the invited email, and selects **Join workspace**. An invitation expires after seven days. Sending a fresh invitation invalidates the previous link for that address. Owners and Members can manage project tasks, choose a workspace member as the assignee, and use **Assigned to me** to filter the project.

Create or select a workspace tag in the **Tags** section when adding or editing a project task. Members can reuse those tags across projects in the same workspace and filter each project by tag.

Project tasks update live in List, Board, Calendar, and open task details. Personal task views also update across tabs signed in to the same account. The workspace owner can open **Audit log** from the workspace page to see who changed tasks, added comments or checklist steps, and managed projects, tags, or membership. The log starts recording when this feature is installed and keeps deletion entries.

## Run locally from scratch

### 1. Install the tools and get the source

Install Git, Node.js 24 with npm, and Docker with the Compose v2 plugin. Start Docker Desktop on Windows or macOS, or Docker Engine on Linux. The commands below are for a local development setup.

```sh
git clone https://github.com/Thanhnguyen11111/TaskFlow.git
cd TaskFlow
node --version
npm --version
docker compose version
```

Use the branch or source archive containing the features listed above. If a teammate has only shared the changes locally, use their source archive or checkout.

### 2. Start MySQL and wait for it to accept connections

From the repository root:

```sh
docker compose up -d mysql
docker compose ps
docker compose exec mysql mysql --user=taskflow_user --password taskflow_db -e "SELECT 1"
```

Enter `taskflow_password` when prompted. Continue when the query returns `1`. The container initializes the `taskflow_db` database on its first start and stores data in the Compose volume. If the check fails during initialization, check `docker compose logs --tail=50 mysql` and retry.

If you already run MySQL 8 locally, create a development database and grant a local user access to it. Skip Compose and set `DATABASE_URL` in the next step to match that database.

### 3. Set up and start the backend

Open a terminal in the repository root. On **Windows PowerShell**:

```powershell
cd backend
Copy-Item .env.example .env
```

On **macOS or Linux**:

```sh
cd backend
cp .env.example .env
```

The template works with the default Compose service. If you use a different MySQL host, published port, user, or database, update `backend/.env` before running Prisma. Then run these commands in the same terminal:

```sh
npm ci
npm run prisma:push
npm run start:dev
```

Keep the terminal open. Prisma creates the tables and generates Prisma Client. The API listens on `http://localhost:5000/api`, and its documentation is available in [Swagger UI](http://localhost:5000/api/docs).

### 4. Start the frontend and create an account

Open a second terminal in the repository root:

```sh
cd frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and let the first page finish loading. Register a new account and create a task. A new database starts with no accounts or tasks. If you change the API URL, set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` (include the `/api` suffix) and restart Next.js.

### Load demo data

After MySQL is running and you have run `npm run prisma:push`, run `npm run seed:demo` from `backend/`. Then sign in to the local frontend with either demo account.

| Role | Email | Initial password |
|---|---|---|
| Owner | `demo.owner@taskflow.test` | `TaskFlowDemo!2026` |
| Member | `demo.member@taskflow.test` | `TaskFlowDemo!2026` |

Open **Workspaces → TaskFlow Demo Studio**. **Product Launch** and **Customer Support** contain eight project tasks across To Do, In Progress, and Done. **My Tasks** contains a separate personal task for each account. Sign in as Member to try **Assigned to me** and see the seeded assignment, comment, and deadline alerts. Due dates are relative to the time each sample task is created.

Run the seed again to recreate missing demo accounts, projects, or tasks. Existing task edits, account details, and notification read states are preserved. Use these credentials for local development and demos.

### Enable invitation emails

Set these variables in `backend/.env` and restart the backend. Use an app URL the person receiving the invitation can open.

```dotenv
APP_PUBLIC_URL="https://taskflow.example.com"
SMTP_HOST="smtp.example.com"
SMTP_PORT=587
SMTP_FROM="TaskFlow <invites@example.com>"
SMTP_USER="your-smtp-user"
SMTP_PASS="your-smtp-password"
SMTP_SECURE=false
SMTP_REQUIRE_TLS=true
```

Use the host, port, sender, and credentials provided by your SMTP service. For implicit TLS, set `SMTP_SECURE=true` and use the provider's TLS port, typically 465. For a local SMTP test inbox, set `APP_PUBLIC_URL` to your local frontend URL and leave `SMTP_USER` and `SMTP_PASS` blank if the inbox does not require them. [Nodemailer SMTP options](https://nodemailer.com/smtp)

The invitation form reports whether SMTP accepted the message. If SMTP is unavailable or rejects the message, the form gives the owner a link they can copy and send privately.

### Run background task emails

Start MySQL and Redis from the repository root. If MySQL is already running, Compose keeps using its existing data volume.

```sh
docker compose up -d mysql redis
```

Set `REDIS_URL=redis://127.0.0.1:6379` in `backend/.env`, configure SMTP as above, and make sure `APP_PUBLIC_URL` is the frontend address recipients can open. Then run `npm run prisma:push` and restart the backend. The worker runs with the backend and uses the same email settings as workspace invitations. Redis persists the queue and uses the `noeviction` policy. [BullMQ connections and Redis settings](https://docs.bullmq.io/guide/connections)

- Assigning a task to another workspace member queues an email to the new assignee. A personal task with a deadline sends its reminder to its owner. An assigned project task sends its reminder to its assignee.
- TaskFlow schedules reminders 24 hours before the current deadline. If a task is already within that window, the worker queues the reminder on its next check. The worker skips expired deadlines and rechecks the task and recipient before sending.
- The worker checks MySQL for pending emails every 10 seconds and retries temporary delivery failures. The local API still runs with email delivery disabled if Redis or SMTP settings are missing.

### Enable Dashboard caching

Run `docker compose up -d redis` from the repository root and set `REDIS_URL=redis://127.0.0.1:6379` in `backend/.env`. From `backend/`, run `npm run prisma:push` once to add the Dashboard revision table, then restart the backend.

Dashboard statistics are cached for up to 30 seconds. Analytics are cached for up to 60 seconds per user, time zone, and local date. Saving a personal task or tag changes the Dashboard revision in the same MySQL transaction, so subsequent requests use a fresh cache key. The dashboard reads from MySQL during Redis outages.

### Enable AI Task Assistant

Set `OPENAI_API_KEY` in `backend/.env` and restart the backend. Leave `OPENAI_MODEL` unset to use `gpt-6-luna`, or set it to a model that supports Structured Outputs in the Responses API. [OpenAI API quickstart](https://developers.openai.com/api/docs/quickstart) · [GPT-6 Luna model](https://developers.openai.com/api/docs/models/gpt-6-luna)

In **Create Task** or **Edit Task**, enter the title and description, open **AI Task Assistant**, and select **Generate suggestions**. The request sends the title, description, and calendar context to OpenAI. Choose checklist steps to add to your draft and apply the suggested deadline separately. Edit or remove draft steps before saving. The task and its new checklist steps save together. Existing checklist steps are preserved.

### Connection troubleshooting

| Symptom | Check |
|---|---|
| Compose cannot connect to Docker | Start Docker Desktop or Docker Engine, then run `docker compose ps` again. |
| Port 3306 is already in use or Prisma cannot connect | Check the MySQL readiness command. If using a different host port, update the binding in Compose and the port in `DATABASE_URL` to match. |
| Prisma rejects the database login | Confirm that the database and user in `DATABASE_URL` match the MySQL instance. The Compose initialization settings apply when the data volume is first created. |
| The frontend loads but login fails to reach the API | Open Swagger to verify the backend. Use `localhost` consistently and set `CORS_ORIGIN` in `backend/.env` to the exact frontend origin if it differs from `http://localhost:3000`. |
| PowerShell blocks `npm.ps1` | Run the same commands with `npm.cmd` in PowerShell, or run them in Command Prompt. |
| The project stays on **Connecting live updates…** | Make sure `CORS_ORIGIN` matches the frontend origin. Forward WebSocket upgrades for `/api/socket.io/` if you use a reverse proxy. Live connections are shared within one backend process. |
| AI Task Assistant cannot generate suggestions | Confirm that `OPENAI_API_KEY` is set on the backend, the account has API access, and the configured model supports Structured Outputs. |

To stop the apps, press **Ctrl+C** in both terminals. From the repository root, run `docker compose stop mysql` to stop the database container and keep its data.

## Testing and quality assurance

The [manual QA plan](docs/TESTING.md) covers calendar, productivity, and collaboration features. See the [workspace and assignment scenarios](docs/TESTING.md#39-workspaces-projects-and-assignment) for memberships and personal task isolation, and the [background email scenarios](docs/TESTING.md#310-background-task-emails) for assignment delivery, reminder timing, and Redis recovery.

Run the backend unit tests and build from `backend/`:

```sh
npm test -- --runInBand
npm run build
```

From `frontend/`, run `npm run build` to check types and compile the production frontend. [GitHub Actions](.github/workflows/ci.yml) runs the backend unit tests, builds both apps, and checks that the backend starts with a temporary MySQL database and Redis instance.

The [Postman collection](postman/TaskFlow_API.postman_collection.json) and [local environment](postman/TaskFlow_Local.postman_environment.json) contain requests for the original API flows. Keep Postman's cookie jar enabled when signing in. For protected requests with a Bearer override, set the request's authorization to **No Auth** so it uses the stored HTTP-only access cookie.

## Deploy to Vercel

Import `Thanhnguyen11111/TaskFlow` with the repository root as the project root. The root `vercel.json` deploys Next.js and NestJS as two Vercel Services on the same domain. `/api/` routes to NestJS, including `/api/socket.io/`, and the frontend uses the same origin for authentication. Keep Vercel's system environment variables enabled. [Vercel Services](https://vercel.com/docs/services) · [Vercel WebSockets](https://vercel.com/docs/functions/websockets)

Set these environment variables in the Vercel project before deploying. Use separate data stores for Preview and Production when enabling both environments.

| Variable | Value |
|---|---|
| `DATABASE_URL` | MySQL connection URL reachable from Vercel. Prepare the target schema from `backend/` with `npm ci` and `npm run prisma:push` using that environment's URL. |
| `REDIS_URL` | Redis TCP URL reachable from Vercel. Use `rediss://` for a TLS endpoint. The same Redis instance carries Dashboard cache, Socket.IO events and BullMQ jobs. Configure `noeviction` for the queue. |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Two independent random secrets of at least 32 characters each. |
| `APP_PUBLIC_URL`, `CORS_ORIGIN` | Set these to your production origin when using a custom domain. The standard Vercel deployment URLs are detected automatically. |
| `SMTP_*` | Configure the production SMTP settings to send workspace invitations and task emails. |
| `OPENAI_API_KEY` | Configure this to enable AI Task Assistant. |

The `task_email` daemon is set to zero instances until SMTP is configured. Once the SMTP and Redis connections are ready, scale it to one instance in the Vercel project. It runs the BullMQ worker separately from the API. [Vercel Daemons](https://vercel.com/docs/daemons)

### Automatic production deployment with GitHub Actions

The [CI/CD workflow](.github/workflows/ci.yml) runs checks for pull requests into `main` and pushes to `main`. After both jobs pass on a push, it builds a staged production deployment on Vercel. It verifies `/login` and the NestJS OpenAPI endpoint, then promotes the tested deployment to the production domains if the commit is still at the tip of `main`. `vercel.json` disables Vercel's direct Git deployments so GitHub Actions controls when the domains move. [Vercel CLI deploy](https://vercel.com/docs/cli/deploy) · [Vercel CLI promote](https://vercel.com/docs/cli/promote)

Set up the deployment once after the Vercel project and its production variables are ready.

1. In GitHub, open **Settings → Environments**, create `production`, and allow deployments from `main`.
2. From the repository root, run `npx vercel@68.9.0 link` and select the existing `taskflow` project.
3. In the GitHub `production` environment, add the deployment secrets below.

   | Secret | Value |
   |---|---|
   | `VERCEL_TOKEN` | Token from [Vercel Account Settings → Tokens](https://vercel.com/account/settings/tokens) with access to the project. |
   | `VERCEL_ORG_ID` | `orgId` from `.vercel/project.json` in the linked checkout. |
   | `VERCEL_PROJECT_ID` | `projectId` from the same file. |

4. Push or merge to `main`, then open **Actions → TaskFlow CI/CD** to check the result. The live address is listed under **Domains** in the Vercel dashboard.

Apply required production schema changes before releasing code that depends on them. The workflow runs `prisma db push` against its disposable CI database. Application variables such as `DATABASE_URL`, `REDIS_URL`, and `JWT_SECRET` are managed in Vercel's Production environment.

## Architecture and API

The Next.js App Router frontend calls the NestJS REST API. Prisma maps the MySQL models for users, tasks, tags, subtasks, task activity, workspaces, invitations, memberships, and projects. Personal tasks and tags belong to a user. Project tasks are scoped to workspace membership and can be assigned to one member. Each task owns its checklist and timeline. See the [Prisma schema](backend/prisma/schema.prisma).

The API base URL is `http://localhost:5000/api`. Register and login set HTTP-only cookies. Protected routes accept the access cookie or a Bearer JWT. Refresh uses the refresh cookie.

| Area | Routes |
|---|---|
| Authentication | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` |
| Account | `GET /auth/profile`, `PATCH /auth/profile`, `PATCH /auth/password` |
| Tasks and checklist | `GET /tasks`, `POST /tasks`, `GET /tasks/:id`, `PATCH /tasks/:id`, `PATCH /tasks/:id/status`, `DELETE /tasks/:id`, and subtask routes under `/tasks/:id/subtasks` |
| Calendar, notifications, and exports | `GET /tasks/export` accepts filters and an optional `dueFrom`/exclusive `dueBefore` range. `GET /tasks/notifications` returns deadline alerts. The frontend formats the CSV and JSON downloads. |
| Bulk actions | `PATCH /tasks/bulk/status`, `POST /tasks/bulk/delete` |
| Timeline | `GET /tasks/:id/activity`, `POST /tasks/:id/notes` |
| Tags | `GET /tags`, `POST /tags`, `PATCH /tags/:id`, `DELETE /tags/:id` |
| Dashboard | `GET /dashboard/stats`, `GET /dashboard/analytics` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id`, `PATCH /notifications/read-all` |
| Workspaces and projects | `GET /workspaces`, `POST /workspaces`, `POST /workspaces/join`, `GET /workspaces/:id`, project routes under `/workspaces/:id/projects`, `POST /workspaces/:id/invitations`, `DELETE /workspaces/:id/members/:memberId` |
| Member progress | `GET /workspaces/:id/projects/:projectId/progress` |

## 👨‍💻 Portfolio Relevance & Interview Guide

- **For Backend Developer Intern**:
  - Explains Dependency Injection, NestJS modular architecture, and custom Passport strategies.
  - Demonstrates high-performance database querying with Prisma and composite MySQL indexes.
  - Highlights defensive programming against IDOR / horizontal authorization vulnerabilities.
- **For Frontend Developer Intern**:
  - Explains Next.js App Router, Server vs. Client component boundaries, and reusable UI components.
  - Demonstrates form state management and schema validation with React Hook Form and Zod.
  - Highlights clean state transitions with loading skeletons, toast notifications, and empty states.
- **For Software Tester / QA Intern**:
  - Highlights systematic test case design covering positive, negative, boundary, and security test types.
  - Includes a Postman collection and standard industry defect reporting templates.
