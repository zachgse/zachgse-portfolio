import Image from "next/image";
import Marquee from "react-fast-marquee";
import { Code } from "lucide-react";
import { listSkills } from "@/db/queries";
import type { SkillType } from "@/utils/types";
import { canOptimizeImage } from "@/utils/site";

const SkillRow = ({ items, direction }: { items: SkillType[], direction?: "right" }) => {
    if (items.length === 0) return null;
    return (
        <Marquee gradient={false} speed={35} direction={direction} loop={0} autoFill>
            {items.map((skill) => (
                <Image key={skill.id} src={skill.icon} alt={skill.name} width={40} height={40} className="w-10 h-10 mx-1" unoptimized={!canOptimizeImage(skill.icon)}/>
            ))}
        </Marquee>
    )
}

const Skills = async() => {
    const skills = await listSkills();
    const firstRow = skills.filter((skill) => skill.row === 1);
    const secondRow = skills.filter((skill) => skill.row === 2);
    return (
        <div className="w-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Code size={20}/>
                <h2 className="font-bold text-2xl">Skills</h2>
            </div>
            {skills.length === 0 && <p className="text-sm">No skills to show yet.</p>}
            <SkillRow items={firstRow}/>
            <SkillRow items={secondRow} direction="right"/>
        </div>
    )
}

export default Skills;
