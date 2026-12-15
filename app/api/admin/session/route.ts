import { NextResponse } from "next/server"
import { getAdmin } from "@/lib/auth"

// Lets the static public site learn whether the visitor is the admin, without making every page dynamic.
// Session cookie only; exposes a single boolean.
export async function GET() {
    const admin = await getAdmin().catch(() => null)
    return NextResponse.json({ admin: !!admin }, { headers: { "Cache-Control": "no-store" } })
}
