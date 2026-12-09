import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import { getProfile } from "@/db/queries"
import AboutForm from "@/components/admin/AboutForm"

export const metadata: Metadata = { title: "About" }

const AboutAdminPage = async () => {
    await requireAdmin()
    const profile = await getProfile()

    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">About</h1>
            <AboutForm
                initial={profile ? { name: profile.name, photo: profile.photo, email: profile.email, bio: profile.bio } : undefined}
            />
        </div>
    )
}

export default AboutAdminPage
