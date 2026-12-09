"use client"
import React from "react";
import { Star } from "lucide-react";

type Item = { id: number, title: string, description: string }

const ExpertiseView = ({ items }: { items: Item[] }) => {
    const [openIndex,setOpenIndex] = React.useState<number|null>()

    return (
        <div className="w-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Star size={20}/>
                <h2 className="font-bold text-2xl">Expertise</h2>
            </div>
            <div>
                {items.length === 0 && <p className="text-sm">No expertise to show yet.</p>}
                {items.map((item, index) => (
                    <div
                    key={item.id}
                    className={`transition-all duration-300 ease-in-out collapse collapse-plus ${
                        openIndex === index ? "collapse-open" : ""
                    }`}
                    >
                    <div className="flex items-center gap-4 collapse-title font-semibold cursor-pointer
                        border-b border-gray-300 dark:border-[#2c2c2c]"
                        onClick={() => setOpenIndex(() => (
                            openIndex === index ? null : index
                        ))}
                    >
                        {item.title}
                    </div>
                    <div className="collapse-content text-sm">
                        <div className="mt-3">
                        {item.description}
                        </div>
                    </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default ExpertiseView;
