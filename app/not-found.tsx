import type { Metadata } from "next";
import NotFound from "@/components/features/NotFound";
import SiteShell from "@/components/features/SiteShell";
import { getCurrentResume } from "@/db/queries";
import { FALLBACK_RESUME_URL } from "@/utils/site";

export const metadata: Metadata = { title: "Zach Estrella | Page not found" };

// Unmatched URLs render only inside the root layout (which already provides the page background),
// so this adds the site chrome itself.
const RootNotFound = async () => {
  const resume = await getCurrentResume().catch(() => null);
  return (
    <SiteShell resumeUrl={resume?.file_url || FALLBACK_RESUME_URL}>
      <NotFound />
    </SiteShell>
  );
};

export default RootNotFound;
