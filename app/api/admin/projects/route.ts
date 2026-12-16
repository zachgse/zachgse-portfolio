import {
    countProjects,
    createProject,
    listProjects,
} from "@/db/queries"
import { json, parseListParams, readJsonBody, withAdmin } from "../_lib/handler"

export const maxDuration = 60

export const GET = withAdmin(async ({ request }) => {
    const options = parseListParams(request)
    const [data, total] = await Promise.all([
        listProjects(options),
        countProjects({ includeInactive: options.includeInactive === true }),
    ])
    return json({ data, total })
})

export const POST = withAdmin(async ({ request }) => {
    const body = await readJsonBody(request)
    return json({ data: await createProject(body) }, 201)
})
