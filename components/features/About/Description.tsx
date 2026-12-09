import { getProfile } from "@/db/queries";
import DescriptionView from "@/components/features/About/DescriptionView";

// Used until the profile row exists in the database.
const FALLBACK_BIO = `I’m a Full-Stack Web Developer with 3 years of professional experience, specializing in backend development using PHP (Laravel). I build secure, scalable, and maintainable systems with a strong focus on clean architecture, efficient data flow, and performance optimization. My experience includes designing and integrating RESTful APIs, optimizing SQL databases through indexing and query tuning, and applying structured data modeling for reliable backend systems. I also have exposure to NoSQL solutions such as MongoDB for flexible and unstructured data use cases. On the frontend, I work with React, TypeScript, and Next.js to build responsive, type-safe applications with modern UI patterns. I’ve implemented performance strategies such as caching with Redis, rate limiting, and background processing to improve system reliability and scalability. Recently, I’ve also been exploring AI-powered applications and system design principles, with a growing interest in architecture patterns that support scalable, intelligent, and production-ready software systems.`;

const Description = async() => {
    const profile = await getProfile();
    return <DescriptionView bio={profile?.bio || FALLBACK_BIO}/>;
}

export default Description;
