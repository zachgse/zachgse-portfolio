"use client"

import { useActionState } from "react"
import { login, type LoginState } from "./actions"

const initialState: LoginState = { error: null }

const LoginForm = () => {
    const [state, formAction, pending] = useActionState(login, initialState)

    return (
        <form action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
                <label htmlFor="email" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Email
                </label>
                <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="username"
                    disabled={pending}
                    className="input input-bordered w-full bg-white text-gray-900 dark:bg-[#313131] dark:text-gray-100"
                />
            </div>
            <div className="flex flex-col gap-1">
                <label htmlFor="password" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Password
                </label>
                <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="current-password"
                    disabled={pending}
                    className="input input-bordered w-full bg-white text-gray-900 dark:bg-[#313131] dark:text-gray-100"
                />
            </div>
            {state.error && (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                    {state.error}
                </p>
            )}
            <button type="submit" className="btn btn-neutral w-full" disabled={pending}>
                {pending && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                {pending ? "Signing in" : "Sign in"}
            </button>
        </form>
    )
}

export default LoginForm
