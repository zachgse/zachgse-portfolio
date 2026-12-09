import type { MetadataRoute } from "next";
import { listProjects } from "@/db/queries";
import { siteUrl } from "@/utils/site";

export const revalidate = 3600;

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
    const entries: MetadataRoute.Sitemap = [
        { url: `${siteUrl}/`, changeFrequency: "monthly", priority: 1 },
        { url: `${siteUrl}/about`, changeFrequency: "monthly", priority: 0.8 },
        { url: `${siteUrl}/project`, changeFrequency: "weekly", priority: 0.8 },
        { url: `${siteUrl}/achievement`, changeFrequency: "monthly", priority: 0.6 },
    ];

    try {
        const projects = await listProjects();
        for (const project of projects) {
            entries.push({
                url: `${siteUrl}/project/${project.slug}`,
                lastModified: new Date(project.created_at),
                changeFrequency: "monthly",
                priority: 0.7,
            });
        }
    } catch (error) {
        console.error("sitemap: could not load projects", error);
    }

    return entries;
};

export default sitemap;
