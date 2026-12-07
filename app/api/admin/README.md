# Admin API

JSON API for managing projects and certifications. Same-origin and token clients only (no CORS headers).
All responses carry `Cache-Control: no-store`. There is no DELETE: to remove an item, set `is_active` to `false`.

## Authentication

Either:
- `Authorization: Bearer <ADMIN_API_TOKEN>` (token must be at least 32 characters), or
- the admin session cookie (sign in at `/admin/login`). For non-GET requests with a session, the `Origin` header must match the request host, otherwise `403`.

Missing or invalid credentials return `401 {"error":"Unauthorized"}` with `WWW-Authenticate: Bearer`.

## Endpoints

| Method | Path | Success |
|---|---|---|
| GET | `/api/admin/projects?includeInactive=&limit=&offset=` | 200 `{ data: Project[], total }` |
| POST | `/api/admin/projects` | 201 `{ data: Project }` |
| GET | `/api/admin/projects/{id}` | 200 `{ data }` |
| PATCH | `/api/admin/projects/{id}` | 200 `{ data }` |
| GET | `/api/admin/certifications?includeInactive=&limit=&offset=` | 200 `{ data: Certification[], total }` |
| POST | `/api/admin/certifications` | 201 `{ data: Certification }` |
| GET | `/api/admin/certifications/{id}` | 200 `{ data }` |
| PATCH | `/api/admin/certifications/{id}` | 200 `{ data }` |

List query params: `includeInactive` (`true`|`false`, default `true`), `limit` (1-100), `offset` (>= 0). `total` counts rows matching `includeInactive`.
`{id}` must be a positive integer. PATCH accepts a partial body (at least one field). `{"is_active": true|false}` alone is a quick activate/deactivate.
Other methods return `405` with an `Allow` header.

## Request bodies

`Content-Type: application/json` is required (`415`), max 100 KB (`413`), valid JSON (`400`). Unknown fields are ignored. `id` and `created_at` are managed by the database.

Project (POST requires the fields without a default):
- `name` string 1-120, trimmed
- `slug` string 1-100, lowercase kebab-case, unique
- `description` string 1-10000
- `developed_at` `YYYY-MM-DD`, real date
- `tags` `[{ "tag": string 1-50 }]`, max 30 (default `[]`)
- `images` `[{ "url": http(s) URL }]`, max 20 (default `[]`)
- `preview_url`, `github_url` http(s) URL, optional or null
- `is_active` boolean (default `true`)

Certification:
- `title`, `issuer` string 1-200
- `url` http(s) URL (max 2048)
- `icon`, `image` http(s) URL or root-relative path (`/assets/img/x.png`)
- `achieved_at` `YYYY-MM-DD`, real date
- `is_active` boolean (default `true`)

## Errors

Body shape: `{ "error": string, "fieldErrors"?: { [field]: string[] } }`. Form-level validation messages are under `fieldErrors._form`.

| Status | Meaning |
|---|---|
| 400 | Validation failed, malformed JSON, invalid id or query param |
| 401 | Not authenticated |
| 403 | Session request failed the Origin check |
| 404 | Item not found |
| 405 | Method not supported |
| 409 | Conflict (for example duplicate project `slug`) |
| 413 | Body larger than 100 KB |
| 415 | Content-Type is not `application/json` |
| 500 | `{ "error": "Internal server error" }` |

## Examples

Create a project:

```bash
curl -X POST https://example.com/api/admin/projects \
  -H "Authorization: Bearer $ADMIN_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"My Project","slug":"my-project","description":"What it does","developed_at":"2025-01-31","tags":[{"tag":"Next.js"}]}'
```

Deactivate a certification:

```bash
curl -X PATCH https://example.com/api/admin/certifications/3 \
  -H "Authorization: Bearer $ADMIN_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"is_active":false}'
```
