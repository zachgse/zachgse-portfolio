// Dummy env so no test can reach a real service.
process.env.ADMIN_EMAIL = "admin@example.com"
process.env.ADMIN_API_TOKEN = "t".repeat(64)
process.env.DATABASE_URL = "postgres://user:pass@127.0.0.1:1/none"
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co"
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY = "sb_publishable_dummy"
