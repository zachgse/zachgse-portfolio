import { getCertificationById, setCertificationActive, updateCertification, NotFoundError } from "@/db/queries"
import { isActiveOnly, json, parseId, readJsonBody, withAdmin } from "../../_lib/handler"

export const maxDuration = 60

type Params = { id: string }

export const GET = withAdmin<Params>(async ({ params }) => {
    const data = await getCertificationById(parseId(params.id))
    if (!data) throw new NotFoundError("Certification")
    return json({ data })
})

export const PATCH = withAdmin<Params>(async ({ request, params }) => {
    const id = parseId(params.id)
    const body = await readJsonBody(request)
    const data = isActiveOnly(body) ? await setCertificationActive(id, body.is_active) : await updateCertification(id, body)
    return json({ data })
})
