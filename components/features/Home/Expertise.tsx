import { listExpertise } from "@/db/queries";
import ExpertiseView from "@/components/features/Home/ExpertiseView";

const Expertise = async() => {
    const items = await listExpertise();
    return <ExpertiseView items={items.map(({ id, title, description }) => ({ id, title, description }))}/>;
}

export default Expertise;
