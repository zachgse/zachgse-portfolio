"use client"

import { useActionState } from "react"
import { Lock, LogIn, Mail } from "lucide-react"
import { login, type LoginState } from "./actions"

const initialState: LoginState = { error: null }

const inputClass =
    "input w-full border-gray-300 bg-white text-gray-900 focus-within:border-info focus-within:outline-info dark:border-[#3a3a3a] dark:bg-[#2c2c2c] dark:text-gray-100"

const LoginForm = () => {
    const [state, formAction, pending] = useActionState(login, initialState)

    return (
        <form action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
                <label htmlFor="email" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Email
                </label>
                <label className={inputClass}>
                    <Mail size={16} className="text-gray-400" aria-hidden="true" />
                    <input
                        id="email"
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="username"
                        disabled={pending}
                        className="grow"
                    />
                </label>
            </div>
            <div className="flex flex-col gap-1">
                <label htmlFor="password" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Password
                </label>
                <label className={inputClass}>
                    <Lock size={16} className="text-gray-400" aria-hidden="true" />
                    <input
                        id="password"
                        name="password"
                        type="password"
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete="current-password"
                        disabled={pending}
                        className="grow"
                    />
                </label>
            </div>
            {state.error && (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                    {state.error}
                </p>
            )}
            <button type="submit" className="btn btn-info mt-2 w-full text-white hover:opacity-80 disabled:bg-sky-500/60 disabled:text-white/90" disabled={pending}>
                {pending ? (
                    <span className="loading loading-spinner loading-sm" aria-hidden="true" />
                ) : (
                    <LogIn size={18} aria-hidden="true" />
                )}
                {pending ? "Signing in" : "Sign in"}
            </button>
        </form>
    )
}

export default LoginForm
