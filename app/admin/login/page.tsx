import type { Metadata } from "next"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import BannerImg from "@/public/assets/img/banner.jpg"
import GradPic from "@/public/assets/img/grad.png"
import LoginForm from "./LoginForm"

export const metadata: Metadata = {
    title: "Login",
}

const LoginPage = () => (
    // Graph-paper background, tiled at a fixed width (~40px squares) so they stay small on wide screens.
    <div className="relative flex h-dvh flex-col items-center justify-center gap-4 overflow-hidden bg-[url('/assets/img/bg.jpg')] bg-size-[600px_auto] bg-repeat p-4 sm:p-6">
        <div className="absolute inset-0 bg-white/50 dark:bg-[#313131]/90" aria-hidden="true" />
        <div className="relative w-full max-w-sm overflow-hidden rounded-lg border border-gray-300 bg-white text-black shadow-lg dark:border-[#212121] dark:bg-[#212121] dark:text-white">
            <div className="relative h-28">
                <Image src={BannerImg} alt="" fill sizes="384px" className="object-cover" priority />
            </div>
            <div className="-mt-12 flex flex-col items-center gap-1 px-6">
                <div className="relative h-24 w-24 overflow-hidden rounded-full border-4 border-white dark:border-[#212121]">
                    <Image src={GradPic} alt="Zach Estrella" fill sizes="96px" className="object-cover object-top" priority />
                </div>
                <h1 className="mt-2 text-2xl font-bold">Zach Estrella</h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">Sign in to the admin dashboard</p>
            </div>
            <div className="p-6">
                <LoginForm />
            </div>
        </div>
        {/* Plain <a> on purpose: /admin pages send a nonce CSP, and a client-side <Link> navigation
            keeps that CSP, which blocks the inline <style> tags public-site libraries inject
            (e.g. react-fast-marquee). A full page load picks up the public site's headers. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
            href="/"
            className="relative flex items-center gap-2 rounded-md bg-white/80 px-3 py-1 text-sm text-gray-700 hover:text-info dark:bg-[#212121]/80 dark:text-gray-300 dark:hover:text-info"
        >
            <ArrowLeft size={16} />
            Back to portfolio
        </a>
    </div>
)

export default LoginPage
