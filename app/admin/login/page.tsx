import type { Metadata } from "next"
import LoginForm from "./LoginForm"

export const metadata: Metadata = {
    title: "Login",
}

const LoginPage = () => (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
        <div className="card w-full max-w-sm bg-white shadow-md dark:bg-[#232323]">
            <div className="card-body">
                <h1 className="card-title text-gray-900 dark:text-gray-100">Admin login</h1>
                <LoginForm />
            </div>
        </div>
    </div>
)

export default LoginPage
