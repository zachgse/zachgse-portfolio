'use client'

type SiteErrorProps = {
    error: Error & { digest?: string }
    unstable_retry: () => void
}

// Never render error.message: it may contain internal details.
const SiteError = ({ error, unstable_retry }: SiteErrorProps) => (
    <div role="alert" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 text-center text-gray-900 dark:text-gray-100">
        <div className="flex items-center gap-4">
            <p className="text-2xl font-semibold">Oops</p>
            <p aria-hidden="true">|</p>
            <p>Something went wrong.</p>
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-400">Please try again in a moment.</p>
        <button type="button" onClick={() => unstable_retry()} className="btn btn-neutral">
            Try again
        </button>
        {error.digest && <p className="text-xs text-gray-500 dark:text-gray-500">Reference: {error.digest}</p>}
    </div>
)

export default SiteError
