# TeachingWeb

A multi-role teaching management platform with AI-powered grading and self-study tracking.

## Tech Stack

- **Framework**: Next.js 16 (App Router + Turbopack)
- **Language**: TypeScript, React 19
- **Database**: PostgreSQL 16 + Prisma ORM
- **Auth**: Custom session-based auth + bcrypt + 2FA (TOTP)
- **AI**: Google Gemini (Pro / Flash, supports API gateway)
- **Styling**: Tailwind CSS 4
- **Email**: Resend

## Roles

| Role | Path | Description |
|------|------|-------------|
| Student | `/student` | Task submission, self-study mode, AI tutoring, practice quizzes, grades |
| Task Teacher | `/teacher` | Task management, course library, question bank, AI grading, analytics |
| In-Class Teacher | `/in-class-teacher` | Classroom monitoring, student tracking, grade analysis, feedback |
| Parent | `/parent` | Child progress, grade tracking, task overview |
| Admin | `/admin` | User management, class binding, audit logs, system settings |

## Features

- **Course Library**: Course > Module > Section > Content blocks, with interactive widgets (polls, charts, function graphs, etc.)
- **Task System**: Create, assign, submit, version control, rubric-based grading
- **AI Integration**: Document extraction, flashcard generation, question generation, AI grading, batch scoring
- **Self-Study Mode**: Learning scope snapshots, heartbeat progress tracking, section completion rules
- **Announcements**: Class/teacher announcements, pinning, read tracking, attachments
- **Audit & Security**: Operation logs, login monitoring, role-based access control, 2FA

## Getting Started

```bash
npm install
cp .env.example .env.local  # then fill in your values
npm run db:generate
npm run db:migrate
npm run dev
```

Open http://localhost:3000.

## Deployment

### Bare Metal

```bash
npm ci
npm run db:generate
npx prisma migrate deploy
npm run build
npm start
```

### Docker

```bash
cp .env.production.example .env
# edit .env with your configuration
docker compose up -d
```

This starts the app, a PostgreSQL 16 database, and an optional Nginx reverse proxy. See `docker-compose.yml` and `Dockerfile` for details.

## Environment Variables

```env
# Required
DATABASE_URL="postgresql://user:pass@localhost:5432/teachingweb"
NEXT_PUBLIC_APP_URL="https://your-domain.com"
SESSION_SECRET="<openssl rand -base64 32>"

# AI (direct or via gateway)
AI_API_KEY="your-gemini-api-key"
AI_GATEWAY_URL="http://gateway:3001"   # optional
AI_GATEWAY_KEY="your-gateway-key"      # optional

# Email
RESEND_API_KEY="re_xxx"
EMAIL_FROM="noreply@yourdomain.com"
```

## Project Structure

```
app/
├── admin/              # Admin pages
├── student/            # Student pages
├── teacher/            # Task teacher pages
├── in-class-teacher/   # In-class teacher pages
├── parent/             # Parent pages
├── api/                # API routes
├── login/              # Login
└── settings/           # Settings
lib/                    # Utilities (auth, AI client, email, permissions)
prisma/                 # Database schema & migrations
components/             # Shared components
public/                 # Static assets
```
