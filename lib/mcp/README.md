# Portfolio MCP server

Manage portfolio projects and certifications from an MCP client. Streamable HTTP, stateless, JSON responses, served by `app/api/mcp/route.ts` (tools in `lib/mcp/server.ts`).

## Auth

`Authorization: Bearer <ADMIN_API_TOKEN>` only. Session cookies are rejected (401). Requests with an `Origin` header for a different host get 403. Bodies over 1 MB get 413. GET and DELETE return 405.

## Connect from Claude Code

Add to `.mcp.json` (the token is expanded from your environment, never commit it):

```json
{
  "mcpServers": {
    "zachgse-portfolio": {
      "type": "http",
      "url": "http://localhost:3000/api/mcp",
      "headers": { "Authorization": "Bearer ${ADMIN_API_TOKEN}" }
    }
  }
}
```

Production: use `https://<your-domain>/api/mcp`. Or from the CLI:
`claude mcp add --transport http zachgse-portfolio http://localhost:3000/api/mcp --header "Authorization: Bearer $ADMIN_API_TOKEN"`

Claude Desktop (via the `mcp-remote` bridge): command `npx`, args `["mcp-remote", "<url>", "--header", "Authorization:${AUTH}"]`, env `{ "AUTH": "Bearer <token>" }`.

## Tools

| Tool | Input | Notes |
|---|---|---|
| `list_projects` | `includeInactive?=true`, `limit?` 1-100, `offset?` >=0 | `{ items, total }` |
| `get_project` | `id` or `slug` (exactly one) | includes inactive |
| `create_project` | name, slug, description, developed_at, tags?, images?, preview_url?, github_url?, is_active? | |
| `update_project` | `id` + any create field | omitted fields unchanged |
| `set_project_active` | `id`, `active` | "delete" = set inactive |
| `list_certifications` | same as list_projects | |
| `get_certification` | `id` | |
| `create_certification` | title, issuer, url, icon, image, achieved_at, is_active? | |
| `update_certification` | `id` + any create field | |
| `set_certification_active` | `id`, `active` | |

Formats: dates `YYYY-MM-DD`; slug lowercase kebab-case; URLs http(s); images must already be uploaded (for example through `/admin`). Errors are returned as tool errors (`isError: true`) with field errors for validation failures.
