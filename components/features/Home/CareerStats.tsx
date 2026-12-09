import { countCertifications, countProjects, countSkills } from "@/db/queries";
import CareerStatsView from "@/components/features/Home/CareerStatsView";

const CareerStats = async() => {
    const [projectCount, certCount, skillCount] = await Promise.all([countProjects(), countCertifications(), countSkills()]);
    return <CareerStatsView certCount={certCount} projectCount={projectCount} skillCount={skillCount}/>;
}

export default CareerStats;
