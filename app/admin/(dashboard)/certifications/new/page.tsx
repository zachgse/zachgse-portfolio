import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import CertificationForm from "@/components/admin/CertificationForm"

export const metadata: Metadata = { title: "New certification" }

const NewCertificationPage = async () => {
    await requireAdmin()
    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">New certification</h1>
            <CertificationForm />
        </div>
    )
}

export default NewCertificationPage
