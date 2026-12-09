import Link from "next/link";
import { Folder, House } from "lucide-react";
import Card from "@/components/reusable/Card";

// Shared 404 content for app/not-found.tsx (unmatched URLs) and app/(site)/not-found.tsx (notFound() in site routes).
const NotFound = () => (
    <Card className="flex min-h-[60dvh] w-full flex-col items-center justify-center gap-4 text-center">
        <p aria-hidden="true" className="text-8xl font-bold text-info">404</p>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Page not found</h1>
        <p className="max-w-md text-gray-600 dark:text-gray-400">
            The page you are looking for does not exist or may have moved. Try one of the links below, or ask the chatbot about Zach.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <Link href="/" className="btn btn-info gap-2 text-white hover:opacity-80">
                <House size={18} />
                Home
            </Link>
            <Link href="/project" className="btn btn-outline btn-info gap-2">
                <Folder size={18} />
                Projects
            </Link>
        </div>
    </Card>
);

export default NotFound;
