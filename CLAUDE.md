@AGENTS.md

# CLAUDE.md: zachgse-portfolio

## 1. Project Overview

Zach Estrella's personal portfolio. It is a Next.js full-stack app that shows projects, skills, experience, and certifications, and it includes an **AI chatbot** that answers questions about Zach through a RAG-style pipeline.

| Area | Tech |
|---|---|
| Framework | **Next.js 16.2** (App Router). See AGENTS.md: APIs differ from older versions |
| UI | React 19, Tailwind CSS v4, DaisyUI 5, lucide-react, react-icons; **shadcn/ui** (Radix, `components/ui/`) for admin UI such as dropdowns and dialogs, plus shadcn `chart` (Recharts) for dashboard charts |
| Theme | `next-themes` (class strategy, system default) |
| Data | Supabase Postgres via **Drizzle ORM** (server-only `db/queries`, cached with tags) + Zod validation; Supabase Auth for the admin login |
| AI | Google Gemini (`@google/genai`): embeddings + chat with a JSON response schema (public chatbot); function calling (admin assistant) |
| Forms / UX | react-hook-form, react-countup, react-simple-typewriter, react-fast-marquee, react-loader-spinner |
| Tooling | TypeScript (strict), ESLint 9 (`next/core-web-vitals` + `typescript`) |

### Commands
```bash
npm install         # install deps
npm run dev         # dev server
npm run lint        # ESLint
npx tsc --noEmit    # type check
npm run build       # production build
npm run start       # serve production build
npm test            # Vitest unit tests (run from PowerShell; see §6)
npm run db:generate # drizzle-kit: generate a migration from db/schema.ts
npm run db:migrate  # drizzle-kit: apply migrations (live DB: only with user approval)
```

### Environment (`.env`; see `.env.example`)
`GOOGLE_GEMINI_API_KEY`, `GOOGLE_EMBEDDING_MODEL`, `GOOGLE_LLM_MODEL` (server-only), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`, optional `NEXT_PUBLIC_SITE_URL` (overrides the production URL used for canonicals and the sitemap), and the server-only `DATABASE_URL` (Postgres connection for Drizzle), `ADMIN_EMAIL` and `ADMIN_API_TOKEN` (admin/API/MCP auth), and `VERCEL_ANALYTICS_TOKEN`, `VERCEL_PROJECT_ID`, optional `VERCEL_TEAM_ID` (server-only; admin analytics), and `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (server-only; contact form notifications), and `GITHUB_TOKEN` (server-only; Projects page GitHub contribution timeline via the GraphQL API, no scopes needed; without it the card shows a fallback link).

### How the chatbot works (RAG)
1. `components/features/Chatbot.tsx` POSTs the user's message to `/api/google`.
2. `app/api/google/route.ts` embeds the message with Gemini.
3. `utils/chat.ts` → `generateAugmentedRetrieval()` routes the query by keyword (`project` / `experience` / `license` / `general`), searches the pgvector `documents` table for that type by **cosine similarity** (`db/queries/documents.ts`), and builds the prompt context. If the query fails or takes over 8 s, the route returns 500 and the chat shows its error state.
4. The Gemini chat model answers with a system prompt that ignores chunks scoring below 0.5, and returns `{ message }` JSON.

### How the chatbot's documents stay in sync
1. Every content write in `db/queries` calls `invalidate(tag)`, which schedules `syncDocuments()` with `after()` (all content tags except resumes).
2. `lib/documents.ts` → `syncDocuments()` builds the chunks from the active rows (plus hard-coded education and contact), embeds only chunks whose `content_hash` changed, and upserts them. Chunks of deleted or inactive rows are removed.
3. Edits made directly in Supabase bypass this. The "Resync chatbot" button on the admin dashboard runs the same sync.
4. To put a new field or table into the chatbot, change `buildDocuments()` (and `getDocumentSources()` for a new table).

### How the contact form works (Home → Contact → "Message me")
1. `components/features/ContactModal.tsx` (client) opens the shadcn `Dialog` at 94% of the viewport below lg, 1/2 on lg and 2/5 on xl+. Fields: name, email, message, plus a hidden honeypot `website`.
2. `app/(site)/contact-actions.ts` → `sendContactMessage()` validates with `utils/contact.ts` (`contactSchema`, shared with the client), drops honeypot hits silently, rate limits per IP (3 / 10 min, in-memory, best effort) and sends plain text to Telegram via `lib/contact.ts`.
3. The modal shows a "Message received" confirmation only when Telegram accepted the message; otherwise a form error.

### How the admin assistant works (floating button on every admin dashboard page)
1. `components/admin/AssistantChat.tsx` (client, mounted by `AdminShell`) renders the same floating chat UI as the public Chatbot (`components/reusable/Chat.tsx`) and POSTs `{ history, message }` or `{ history, decision: "approve" | "reject" }` to `/api/admin/assistant`. The server is stateless: the client keeps the Gemini `Content[]` history and sends it every turn.
2. `app/api/admin/assistant/route.ts` accepts the admin **session only** (`getAdmin()`; the Bearer token is ignored) and requires a same-origin request.
3. `lib/assistant.ts` → `runAssistant()` runs a manual Gemini function-calling loop (automatic function calling disabled, at most 6 iterations) over the tools in `lib/admin-tools.ts`, which call `db/queries` directly.
4. **Read** tools run automatically. The first **write** tool stops the loop and returns `status: "confirm"`. It runs only after the admin clicks Confirm, and its args are re-validated with zod first.
5. `AssistantChat.tsx` may only `import type` from `lib/assistant.ts` and `lib/admin-tools.ts` (both are `server-only`).

### How admin create/edit works (modal, no separate pages)
1. `ProjectsTable` / `CertificationsTable` (client) render the page header with the "New …" button and own the modal state: an `open` boolean plus the last `{ mode: "create" } | { mode: "edit", row }`. The last mode and row are kept after the modal closes, so the content stays in place during the close animation. A counter used as the form `key` resets the defaults on every open.
2. `components/admin/FormModal.tsx` wraps the shadcn `Dialog` (`components/ui/dialog.tsx`) and holds `ProjectForm` / `CertificationForm`, which take `onSuccess` / `onCancel`. Edit pre-fills the form from the table row, with no extra fetch. `RowActions` takes an `onEdit` callback, not a link.
3. `saveProject` / `saveCertification` (`app/admin/(dashboard)/*/actions.ts`) do not redirect. They call `revalidatePath` on the list and return either `{ ok: true }` or `{ fieldErrors, formError }`; errors are shown inside the modal. On success the table closes the modal and calls `router.refresh()`.
4. For a new admin module, reuse `FormModal` with the same table-owned state pattern instead of adding `new/` or `[id]/` pages.
5. Resume, Skills, Expertise and Work use the same pattern. `RowActions` also takes optional `onDelete` (opens a confirm `AlertDialog`, `components/ui/alert-dialog.tsx`) and `extraActions` (e.g. Resume's "Set as current"). Their `remove*` actions hard-delete. Errors are mapped by the server-only `components/admin/actionErrors.ts`.
6. About is a single form page (`AboutForm`), not a table: it saves the `profile` singleton with `upsertProfile`.

### Admin dashboard (`/admin`)
1. `app/admin/(dashboard)/page.tsx` (server) fetches every module's total (`{ includeInactive: true }`) and active count in one `Promise.all`. Resumes have no count query: it uses `listResumes()` and counts `is_active` rows as "current".
2. `components/admin/DashboardStats.tsx` (client, for `react-countup`) renders them inside the site `Card`, in the same layout as the Home `CareerStatsView`: a gradient icon tile next to a CountUp number, then the label and an "N active" caption. Each tile links to its module.
3. Each module has its own gradient (set in `DashboardStats`, not in the shared `Icon`, which only has 4) and the same lucide icon as the `AdminShell` menu. When you add a module, add a tile with a new color and icon. About has no tile (singleton).
4. Below the tiles, `AnalyticsPanel` (server, in `<Suspense>` with `AnalyticsSkeleton`) reads Vercel Web Analytics through `lib/analytics.ts` → `getAnalytics(range)` (official REST API `GET https://api.vercel.com/v1/query/web-analytics/visits/aggregate`, 6 parallel queries, `revalidate: 300`). `AnalyticsView` (client) renders KPI tiles with deltas against the previous period, a daily Recharts area chart, and top pages/referrers/countries/devices. The range is `?range=7d|30d` (the Hobby reporting window is 1 month). If the env vars are missing it shows a setup card, and a failed fetch shows an error card. The "Daily visitors" tile is the sum of daily unique visitors. `@vercel/analytics` (`<Analytics />` in `app/layout.tsx`) only collects data.

### Data model (Supabase tables)
- `projects`: `ProjectType` (name, slug, tags, description, images, preview/github URLs, `is_active`, `developed_at`)
- `certifications`: `CertificationType` (title, issuer, url, icon, image, `is_active`, `achieved_at`)
- `resumes`: `ResumeType` (label, file_url, `is_active` = current; a partial unique index allows at most one current). The site layout reads `getCurrentResume()` and falls back to `/assets/pdf/Zach Estrella - Resume.pdf` if none is current or the lookup fails
- `skills`: `SkillType` (name, icon, `row` 1 or 2 = which Home marquee, `sort_order`, `is_active`). The Home "Technologies" stat is `countSkills()`
- `expertise`: `ExpertiseType` (title, description, `sort_order`, `is_active`)
- `profile`: `ProfileType` singleton (`id` always 1; name, photo, email, bio). Read with `getProfile()`, written with `upsertProfile()`. `Me` / `Description` fall back to hard-coded values when it is null
- `work_experiences`: `WorkExperienceType` (role, company, logo, `started_at`, `ended_at` null = Present, `is_active`; a DB check enforces ended >= started)
- `documents`: the chatbot's chunks (type, text, `vector(3072)` embedding, `source_type` + `source_id` unique, `content_hash`). Derived data, rebuilt by `syncDocuments()`. No vector index: pgvector's indexes stop at 2000 dimensions for `vector`
- Education and Contact are still hard-coded.
- Images come from Supabase Storage (`.../storage/v1/object/public/assets/**`, allow-listed in `next.config.ts`). Seeded rows use root-relative paths under `public/assets/` instead. Uploads go through `app/admin/(dashboard)/upload/actions.ts`: `uploadImage` (folders projects, certifications, skills, work, profile; JPEG/PNG/WebP, 5 MB, no SVG) and `uploadPdf` (folder resumes, `%PDF-` magic bytes, 10 MB). Deleting a row does not delete its Storage file.
- All tables have RLS on and no anon/authenticated grants (`db/migrations/manual/`). The site reads them only through Drizzle.

## 2. File Structure

```
zachgse-portfolio/
├── app/                          # Next.js App Router
│   ├── layout.tsx                # Root shell: fonts, globals.css, Providers, background, site-wide SEO metadata + Person JSON-LD
│   ├── robots.ts  sitemap.ts     # robots.txt (disallows /admin, /api) and sitemap.xml (static routes + active projects)
│   ├── opengraph-image.tsx       # Default 1200x630 share image (next/og)
│   ├── providers.tsx             # next-themes ThemeProvider (client)
│   ├── globals.css               # Tailwind v4 + DaisyUI
│   ├── (site)/                   # Public site (route group; URLs have no "(site)")
│   │   ├── layout.tsx            # Renders SiteShell (site links + Chatbot) on the shared AppShell: Sidebar (desktop), Navbar (mobile; its menu button shows the Sidebar in place)
│   │   ├── page.tsx              # Home: Banner, CareerStats, Skills, Expertise, Contact
│   │   ├── about/page.tsx        # About: Me, Description, Certificate, Education, Work
│   │   ├── achievement/page.tsx  # Certifications list (server-rendered, ?page=N pagination)
│   │   ├── project/page.tsx      # All projects
│   │   └── project/[slug]/       # Single project (page.tsx; SSG via generateStaticParams, notFound() for unknown slugs; loading.tsx shows ProjectSingleSkeleton, so unknown slugs are a soft 200 (still noindex), accepted)
│   ├── admin/                    # Admin area (noindex, no public chrome)
│   │   ├── layout.tsx            # Admin metadata (title template, robots noindex)
│   │   ├── (dashboard)/          # requireAdmin layout rendering AdminShell (same AppShell as the site; menu: Dashboard, Projects, Certifications, Resume, Skills, Expertise, About, Work Experience): dashboard (page.tsx: stat tiles for every module), projects/, certifications/, resume/, skills/, expertise/, work/ (list pages only; create/edit open in a modal), about/ (single profile form), upload/; floating AI assistant button
│   │   ├── actions.ts            # logout server action
│   │   └── login/                # Login page, LoginForm (client), login server action
│   └── api/
│       ├── google/route.ts       # POST: Gemini embeddings + RAG chat endpoint
│       ├── mcp/route.ts          # MCP server endpoint (see §6)
│       └── admin/                # REST API: projects + certifications (GET/POST, [id] GET/PATCH); see its README.md
│           └── assistant/route.ts  # POST: admin AI assistant (session only)
├── proxy.ts                      # Next 16 proxy (ex-middleware): refreshes Supabase session, redirects /admin → /admin/login (UX only)
├── lib/
│   ├── auth.ts                   # Server-only: getAdmin, requireAdmin, verifyApiToken, authorizeApiRequest
│   ├── admin-tools.ts            # Server-only: shared tool registry (16 tools, read/write kind, zod shapes, handlers); used by MCP + assistant
│   ├── assistant.ts              # Server-only: Gemini function-calling loop with write confirmation (runAssistant)
│   ├── analytics.ts              # Server-only: Vercel Web Analytics API client + pure helpers (getAnalytics)
│   └── mcp/server.ts             # Registers the admin-tools registry as MCP tools
├── components/
│   ├── ui/                       # shadcn/ui components (button, dropdown-menu, dialog, alert-dialog, chart, table, input); add more with `npx shadcn@latest add <name>`
│   ├── admin/                    # Admin UI: AdminShell (admin links, email + logout footer), DashboardStats (dashboard stat tiles), AnalyticsPanel (server) + AnalyticsView (client) (Vercel analytics section), AssistantChat (floating assistant), ProjectForm, CertificationForm, ResumeForm, SkillForm, ExpertiseForm, WorkForm, AboutForm, ImageUploader, PdfUploader; DataTable (TanStack Table v8, shadcn pattern) + ProjectsTable/CertificationsTable/ResumeTable/SkillsTable/ExpertiseTable/WorkTable + RowActions dropdown (edit, toggle, delete with confirm, extra actions); actionErrors (server-only error mapping); FormModal (reusable create/edit dialog)
│   ├── features/                 # Section-specific components
│   │   ├── About/                # Certificate, Description (server) + DescriptionView (client), Education, Me, Work (DB-backed: profile, work_experiences)
│   │   ├── Achievement/          # AchievementContent
│   │   ├── Home/                 # Banner, CareerStats (server) + CareerStatsView (client), Expertise (server) + ExpertiseView (client), Skills (DB-backed: skills, expertise)
│   │   ├── Project/              # ProjectContent, ProjectList (client; paginated grid) + ProjectCard, ProjectSingleContent, ProjectGallery (client; screenshot filmstrip at natural proportions) + ProjectLightbox (full-size native dialog), GitHub (contribution calendar from the GitHub GraphQL API; right column on xl, below the projects otherwise)
│   │   ├── Chatbot.tsx (launcher; lazy-loads ChatbotPanel.tsx on first open)  Contact.tsx  SiteShell.tsx
│   ├── reusable/                 # Button, Card, Error, Icon; Chat (shared chat UI for Chatbot + admin assistant: ChatWidget, ChatMessages, ChatBubble, ChatTyping, ChatInput); AppShell + Sidebar + Navbar (shared site/admin layout, driven by a NavItem[] list)
│   └── skeleton/                 # Suspense fallbacks (About, Achievement, Career, ProjectAll, ProjectSingle, SectionSkeleton)
├── db/                           # Owned by database-agent (Drizzle ORM)
│   ├── schema.ts                 # Drizzle table definitions (source of truth for the data model)
│   ├── index.ts                  # Server-only Drizzle client (DATABASE_URL)
│   ├── validation.ts             # Zod insert/update schemas (drizzle-zod)
│   ├── queries/                  # Server-only data access layer: projects, certifications, resumes, skills, expertise, profile, work: list/get/count/create/update/setActive (delete only for resumes, skills, expertise, work), typed errors, cache tags
│   └── migrations/               # SQL migrations generated by drizzle-kit (plus hand-written RLS/Storage SQL)
├── drizzle.config.ts             # drizzle-kit config (owned by database-agent)
├── supabase/                     # Owned by database-agent
│   ├── client.ts                 # Browser client (createBrowserClient)
│   └── server.ts                 # Server client (cookies)
├── utils/
│   ├── chat.ts                   # RAG: keyword router, pgvector search, context builder
│   ├── helper.ts                 # formatDate, formatMessage
│   ├── site.ts                   # siteUrl (NEXT_PUBLIC_SITE_URL or https://zachgse.vercel.app), site constants, pageMetadata(), canOptimizeImage()
│   └── types.ts                  # ProjectType, CertificationType, Chat
├── public/assets/{img,pdf}/      # Static images and resume PDF
├── notes.txt                     # Personal scratch notes
├── .claude/agents/               # Subagent definitions (coding-agent, database-agent, testing-agent)
├── next.config.ts  eslint.config.mjs  postcss.config.mjs  tsconfig.json
└── AGENTS.md  CLAUDE.md  README.md  .env.example
```

## 3. AI Instructions (all agents)

- **Read the Next.js docs first.** This is Next.js 16. Check `node_modules/next/dist/docs/` before using any Next API, and follow deprecation notices. Route `params` are a `Promise`.
- **Conventions:**
  - Path alias `@/*` points to the repo root.
  - Server Components are the default; add `"use client"` only when it is needed.
  - Async server data goes inside `<Suspense>` with a `components/skeleton/*` fallback.
  - Page titles follow `Zach Estrella | <Section>`. Public pages build metadata with `pageMetadata()` from `utils/site.ts` (canonical, OG, Twitter, default share image), have exactly one `<h1>`, and use `<h2>` for section titles.
  - Every UI change supports dark mode (`dark:` classes).
  - Shared types go in `utils/types.ts`; helpers go in `utils/helper.ts`.
- **Security:** never read, print, or commit `.env`. Gemini keys stay server-side (`app/api/**`). Never call the real Gemini or Supabase APIs from tests.
- **Version control:** only the orchestrator (the main Claude session) runs git write commands, and only when the user asks. Commit messages are short and imperative ("Add …", "Update …").
- **Scope:** make the requested change and nothing else. Report problems you notice instead of fixing them silently.
- **shadcn/ui and DaisyUI share `app/globals.css`.** shadcn's raw CSS variables are prefixed `--ui-*` (`--ui-border`, `--ui-primary`, …) because DaisyUI already uses names like `--border` (a 1px width). When `shadcn add` writes new variables to `globals.css`, or a component references `var(--<token>)`, rename it to `--ui-<token>`. shadcn's radius overrides and global base styles are left out on purpose so the public site keeps its look. Use shadcn components on the admin side; the public site stays on DaisyUI/Tailwind.
- **Known caveat:** `utils/chat.ts` is server-only: it queries the database. Never import `utils/chat.ts` from a client component.

## 4. Agents

Definitions live in `.claude/agents/`. The **main Claude session is the orchestrator**.

| Agent | File | Owns (may write) | Never writes |
|---|---|---|---|
| **orchestrator** (main session) | n/a | `CLAUDE.md`, `AGENTS.md`, `README.md`, `.claude/**`, git operations | Does not implement large features directly while agents are working |
| **coding-agent** | `.claude/agents/coding-agent.md` | Production code: `app/`, `components/`, `utils/`, configs, `.env.example` (names only) | Test files, `supabase/**`, `.env` |
| **database-agent** | `.claude/agents/database-agent.md` | Data layer: `db/**` (Drizzle schema, Zod validation, queries, migrations), `drizzle.config.ts`, `supabase/**` (client helpers, `seed.sql`), RLS and Storage policies; `utils/types.ts` only when locked to it; `.env.example` (names only) | UI (`app/`, `components/`), test files, `.env`. Never runs anything against the live Supabase project without explicit user approval |
| **testing-agent** | `.claude/agents/testing-agent.md` | Test files (`*.test.*`, `*.spec.*`, `tests/`, `__tests__/`, `e2e/`) and test configs | Production source. It reports bugs instead of fixing them |

Both agents may **read** any file. Each one ends its turn with a structured report (see its definition).

## 5. Distribution (Orchestration Protocol)

**Core rule: no two agents ever edit the same file at the same time.**

### 5.1 File locks
Before dispatching, the orchestrator writes a lock table, shown to the user, for the current batch:

```
| File                               | Locked by     | Task  |
|------------------------------------|---------------|-------|
| components/features/Chatbot.tsx    | coding-agent  | T1    |
| utils/chat.test.ts                 | testing-agent | T2    |
```
- Each task prompt lists its **owned files** explicitly. Agents edit only those.
- A file is in exactly one task's list at a time. Locks are released when that agent's report comes back.
- An agent that needs a file it does not own stops and asks. The orchestrator re-plans; it never grants a file that is already locked.
- `package.json` / `package-lock.json` (dependency installs) and `utils/types.ts` (shared types) are **hot files**. Only one task per batch may hold them, and installs run sequentially.

### 5.2 Workflow
1. **Plan:** break the user request into tasks and assign files to each.
2. **Dispatch coding:** send coding-agent its tasks, and database-agent any schema, query-helper, or `supabase/` tasks. Several tasks may run in parallel **only if their file sets do not overlap**. When a schema change also changes UI, run database-agent first (it defines the table shape and types), then coding-agent.
3. **Verify:** once the coding locks are released, send testing-agent the changed files and the coding-agent / database-agent notes. Testing may run in parallel with coding only on disjoint files (for example, writing tests for `utils/helper.ts` while coding-agent edits `components/`).
4. **Fix loop:** if testing-agent returns FAIL, send the issues to the agent that owns the failing file (coding-agent or database-agent) with the same file locks, then verify again. Stop after 3 loops and escalate to the user.
5. **Wrap up:** the orchestrator summarizes the files changed and the check results, and commits only if the user asked.

### 5.3 Parallelism rules
| Situation | Allowed? |
|---|---|
| coding-agent A on `components/Home/*`, coding-agent B on `app/api/*` | ✅ disjoint |
| database-agent on `supabase/migrations/*` while coding-agent edits `components/About/*` | ✅ disjoint, if the UI does not depend on the new schema |
| database-agent changes a table shape while coding-agent edits a component that reads it | ⚠️ run database-agent first, then coding-agent |
| database-agent applying migrations to the live Supabase project | ❌ never without explicit user approval |
| coding-agent on `utils/chat.ts` while testing-agent writes `utils/chat.test.ts` | ⚠️ only after the coding task finishes (tests depend on the final code) |
| Any two agents on the same path | ❌ never |
| Two tasks installing dependencies at once | ❌ never (lockfile) |
| testing-agent running `npm run build` while coding-agent is still editing | ❌ wait: the results would be stale |

## 6. MCP Server and Roadmap

**Built:** `/api/mcp` (`app/api/mcp/route.ts` + `lib/mcp/server.ts`; see `lib/mcp/README.md`). The tools are defined once in `lib/admin-tools.ts` and shared with the admin assistant, so a tool added or changed there appears in both. Stateless Streamable HTTP, Bearer `ADMIN_API_TOKEN` only. Registered in `.mcp.json` (the token is read from the shell environment, not `.env`). Tools: `list_projects`, `get_project`, `create_project`, `update_project`, `set_project_active`, the same five for certifications, `list_skills`, `create_skill`, `list_expertise`, `update_expertise`, `get_profile`, `update_profile_bio`. They write to the live database through `db/queries`, so agents call write tools only when the user asks.

**Planned tools:**
- `query_portfolio`: run the RAG pipeline (`generateAugmentedRetrieval` + Gemini)
- `run_checks`: lint / tsc / build / tests for testing-agent

**Tests:** Vitest unit tests live in `tests/unit/` (`npm test`). Run them from PowerShell or a `C:\` working directory: under Git Bash's `/c/...` path vitest loads twice and every suite fails. Still planned: Playwright E2E for the authenticated admin flows, and component tests.
