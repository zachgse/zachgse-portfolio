import { requireAdmin } from "@/lib/auth"
import { logout } from "./actions"

const AdminPage = async () => {
    const admin = await requireAdmin()

    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Admin</h1>
            <p className="text-gray-700 dark:text-gray-300">Signed in as {admin.email}</p>
            <form action={logout}>
                <button type="submit" className="btn btn-neutral">
                    Log out
                </button>
            </form>
        </div>
    )
}

export default AdminPage
