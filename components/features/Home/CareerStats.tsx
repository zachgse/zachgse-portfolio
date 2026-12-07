import { countCertifications, countProjects } from "@/db/queries";
import CareerStatsView from "@/components/features/Home/CareerStatsView";

const CareerStats = async() => {
    const [projectCount, certCount] = await Promise.all([countProjects(), countCertifications()]);
    return <CareerStatsView certCount={certCount} projectCount={projectCount}/>;
}

export default CareerStats;
