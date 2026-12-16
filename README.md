# 🌐 Zach Estrella: Personal Portfolio

A full-stack personal portfolio built with **Next.js 16** that shows my projects, skills, experience, and certifications. Every section of the site is managed from a private admin dashboard, so nothing needs a redeploy to update. It also includes a **RAG-inspired AI chatbot** that answers questions about me, an **AI admin assistant** that can manage content through function calling, and an **MCP server** so AI coding agents can work with the same content.

🔗 Live site: [zachgse.vercel.app](https://zachgse.vercel.app)

---

## ✨ Features

### Public site
- ⚡ **Next.js 16 App Router** with React 19 Server Components, streaming, and `<Suspense>` skeletons
- 🗄️ **Fully dynamic content**: projects, certifications, skills, expertise, work experience, the About profile, and the resume PDF all come from the database
- 🤖 **RAG-inspired AI chatbot** powered by the Google Gemini SDK (see below)
- 🔍 **SEO**: per-page metadata (canonical, Open Graph, Twitter), Person JSON-LD, generated `sitemap.xml` and `robots.txt`, a dynamic Open Graph image, and statically generated project pages
- 🎨 Responsive UI with **Tailwind CSS v4 + DaisyUI 5**
- 🌙 Light and dark themes with `next-themes` (follows the system setting)
- 📊 Animated details: typewriter banner, CountUp stats, skill marquees, loaders
- 📈 **Vercel Web Analytics** collects visits on every page

### Admin dashboard (`/admin`)
- 🔐 Login with **Supabase Auth**, restricted to a single admin account
- 🧩 Create, edit, activate/deactivate, and delete every module (Projects, Certifications, Resume, Skills, Expertise, About, Work Experience) in modal forms built with **shadcn/ui**, **TanStack Table**, **react-hook-form**, and **Zod**
- 🖼️ Image and PDF uploads to **Supabase Storage**, with type, size, and file signature checks
- 📊 Dashboard with animated count tiles per module and a **Vercel Web Analytics** panel: page views and daily visitors with changes against the previous period, a daily chart (Recharts), and top pages, referrers, countries, and devices (7 or 30 days)
- 🧠 **AI admin assistant**: a floating chat that reads and edits content through **Gemini function calling**. Read actions run on their own; every write waits for the admin to click Confirm

### For developers and AI agents
- 🔌 **MCP server** at `/api/mcp` (Model Context Protocol, Streamable HTTP) that exposes list, get, create, update, and activate tools for projects and certifications
- 🛠️ **REST API** under `/api/admin` for projects and certifications, secured with a Bearer token
- 🤝 **Agentic coding workflow**: built with Claude Code using an orchestrator plus three specialized subagents (coding, database, testing) that work under file locks (see [CLAUDE.md](CLAUDE.md))
- ✅ **Vitest** unit tests for queries, validation, server actions, auth, uploads, the admin tools, the assistant, MCP, and analytics

---

## 🧠 How the AI chatbot works (RAG)

1. The visitor's question is sent to `/api/google`.
2. The question is turned into an embedding with the **Gemini Embeddings API**.
3. A keyword router picks the topic (projects, experience, licenses, or general) and narrows down the knowledge base, a **pgvector** table in Postgres that re-embeds itself whenever content changes in the admin.
4. Postgres ranks the chunks by **cosine similarity**, and the best matches are added to the prompt as context.
5. The **Gemini chat model** answers in a structured JSON format and ignores chunks that score below 0.5, which keeps the answers grounded in real information about me.

## 🤖 How the admin assistant works

1. The admin chats with the assistant from any dashboard page. The server stays stateless; the browser sends the conversation history each turn.
2. `lib/assistant.ts` runs a Gemini **function-calling loop** (at most 6 steps) over a shared tool registry (`lib/admin-tools.ts`).
3. Read tools run automatically. When the model wants to write, the loop stops and asks for confirmation. The write runs only after the admin approves, and its arguments are validated again with Zod.
4. The same tool registry powers the **MCP server**, so a tool added once is available to both the assistant and external AI agents.

---

## 🛠️ Tech Stack

| Area | Tools |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling / UI | Tailwind CSS v4, DaisyUI 5, shadcn/ui (Radix), lucide-react, react-icons |
| Database | Supabase Postgres, Drizzle ORM, drizzle-kit migrations, Row Level Security |
| Auth / Storage | Supabase Auth (`@supabase/ssr`), Supabase Storage |
| Validation / Forms | Zod, drizzle-zod, react-hook-form |
| AI | Google Gemini SDK (`@google/genai`): embeddings, chat with JSON output, function calling |
| Agent integration | Model Context Protocol SDK (`@modelcontextprotocol/sdk`) |
| Analytics | Vercel Web Analytics (`@vercel/analytics` + Vercel REST API) |
| Tables / Charts | TanStack Table v8, Recharts (shadcn charts) |
| UX extras | next-themes, react-countup, react-simple-typewriter, react-fast-marquee, react-loader-spinner, sonner |
| Testing / Tooling | Vitest, ESLint 9 |
| AI-assisted development | Claude Code (orchestrator + coding, database, and testing subagents) |
| Hosting | Vercel |

---

## 🚀 Getting Started

```bash
# Install dependencies
npm install

# Copy the environment template and fill in your values
cp .env.example .env

# Run the development server
npm run dev
```

### Environment variables

See [.env.example](.env.example) for the full list:

| Variable | Purpose |
|---|---|
| `GOOGLE_GEMINI_API_KEY`, `GOOGLE_EMBEDDING_MODEL`, `GOOGLE_LLM_MODEL` | Gemini chatbot and admin assistant |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | Supabase Auth and Storage |
| `DATABASE_URL`, `DIRECT_DATABASE_URL` | Postgres connection for Drizzle (app and drizzle-kit) |
| `ADMIN_EMAIL`, `ADMIN_API_TOKEN` | Admin login and API/MCP token |
| `VERCEL_ANALYTICS_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID` | Analytics panel on the dashboard (team ID is optional) |
| `GITHUB_TOKEN` | GitHub contribution timeline on the About page |
| `NEXT_PUBLIC_SITE_URL` | Optional override of the public site URL |

### Scripts

```bash
npm run dev          # Development server
npm run build        # Production build
npm run start        # Serve the production build
npm run lint         # ESLint
npm test             # Vitest unit tests
npm run db:generate  # Generate a migration from db/schema.ts
npm run db:migrate   # Apply migrations
npm run db:studio    # Open Drizzle Studio
```

---

## 📁 Project Structure

```
app/            Next.js routes: public site (site), admin dashboard, API routes (chatbot, admin REST, assistant, MCP)
components/     UI: features (public sections), admin (dashboard, forms, tables, assistant), reusable, skeleton, ui (shadcn)
db/             Drizzle schema, Zod validation, server-only queries, migrations
lib/            Auth, admin tool registry, assistant loop, analytics client, MCP server
utils/          RAG helpers, site/SEO helpers, shared types
tests/unit/     Vitest unit tests
.claude/agents/ Subagent definitions for the agentic coding workflow
```

---

## 📌 Purpose

This project shows:

- Full-stack development with Next.js, a typed data layer, and a real admin CMS
- Practical AI integration: embeddings, retrieval, structured output, and function calling with human approval
- Exposing an app to AI agents through MCP
- SEO-focused, performance-minded web architecture
- An agentic development workflow with AI coding agents

## 📄 License

This project is for personal portfolio use.
