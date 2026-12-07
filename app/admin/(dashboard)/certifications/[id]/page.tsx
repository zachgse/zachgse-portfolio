import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { requireAdmin } from "@/lib/auth"
import { getCertificationById } from "@/db/queries"
import CertificationForm from "@/components/admin/CertificationForm"

export const metadata: Metadata = { title: "Edit certification" }

const EditCertificationPage = async ({ params }: { params: Promise<{ id: string }> }) => {
    await requireAdmin()
    const { id: rawId } = await params
    if (!/^\d{1,15}$/.test(rawId)) notFound()
    const cert = await getCertificationById(Number(rawId))
    if (!cert) notFound()

    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Edit certification</h1>
            <CertificationForm
                id={cert.id}
                initial={{
                    title: cert.title,
                    issuer: cert.issuer,
                    url: cert.url,
                    icon: cert.icon,
                    image: cert.image,
                    achieved_at: cert.achieved_at,
                    is_active: cert.is_active,
                }}
            />
        </div>
    )
}

export default EditCertificationPage
