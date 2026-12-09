import SiteShell from "@/components/features/SiteShell";
import { getCurrentResume } from "@/db/queries";

// Used until a resume row exists in the database.
const FALLBACK_RESUME_URL = "/assets/pdf/Zach Estrella - Resume.pdf";

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // A missing table or DB outage must not take down every public page: fall back to the static file.
  const resume = await getCurrentResume().catch((error: unknown) => {
    console.error("[site layout] getCurrentResume failed, using static resume", error instanceof Error ? error.message : "unknown error");
    return null;
  });
  return (
    <div className="min-h-dvh bg-[#f2f1f6] dark:bg-[#313131]">
      <SiteShell resumeUrl={resume?.file_url || FALLBACK_RESUME_URL}>{children}</SiteShell>
    </div>
  );
}
