import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { defaultOgImage, profileImagePath, siteDescription, siteName, siteRole, siteUrl, socialLinks } from "@/utils/site";
import "./globals.css";
import { Providers } from "./providers";
import { Analytics } from "@vercel/analytics/next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `${siteName} | Portfolio`,
  description: siteDescription,
  applicationName: `${siteName} Portfolio`,
  authors: [{ name: siteName, url: siteUrl }],
  creator: siteName,
  keywords: [
    "Zach Estrella",
    "software engineer",
    "full-stack developer",
    "web developer",
    "portfolio",
    "Laravel",
    "Next.js",
    "React",
    "TypeScript",
    "AI developer",
    "AI development",
    "AI integration",
    "AI engineer",
    "LLM integration",
    "generative AI",
    "RAG",
    "chatbot development",
    "Google Gemini",
  ],
  openGraph: {
    type: "website",
    siteName,
    locale: "en_US",
    title: `${siteName} | Portfolio`,
    description: siteDescription,
    url: "/",
    images: [defaultOgImage],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteName} | Portfolio`,
    description: siteDescription,
    images: [defaultOgImage.url],
  },
  robots: { index: true, follow: true },
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: siteName,
  jobTitle: siteRole,
  url: siteUrl,
  image: `${siteUrl}${profileImagePath}`,
  sameAs: Object.values(socialLinks),
  knowsAbout: [
    "AI development",
    "AI integration",
    "Large language models",
    "Retrieval-augmented generation",
    "Full-stack web development",
    "Next.js",
    "React",
    "Laravel",
    "TypeScript",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body>
        <Providers>
          <div className="min-h-dvh bg-[#f2f1f6] dark:bg-[#313131]">
            {children}
          </div>
        </Providers>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c") }}
        />
        <Analytics />
      </body>
    </html>
  );
}
