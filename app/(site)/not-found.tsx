import type { Metadata } from "next";
import NotFound from "@/components/features/NotFound";

export const metadata: Metadata = { title: "Zach Estrella | Page not found" };

// Rendered inside the (site) layout, so the sidebar/navbar/chatbot are already present.
const SiteNotFound = () => <NotFound />;

export default SiteNotFound;
