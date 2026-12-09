"use client"
import React from "react";
import clsx from "clsx";
import { ChevronDown, ChevronUp, UserRound } from "lucide-react";

const DescriptionView = ({ bio }: { bio: string }) => {
    const [expanded,setExpanded] = React.useState<boolean>(false);

    return (
        <div className="w-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <UserRound size={20}/>
                <h2 className="font-bold text-2xl">About</h2>
            </div>
            <p className={clsx(!expanded && "lg:line-clamp-3 line-clamp-6")}>
                {bio}
            </p>
            <div onClick={() => setExpanded(prev=>!prev)}
                className="text-center text-info cursor-pointer hover:underline text-sm">
                {expanded ? (
                    <div className="flex items-center justify-center gap-1">
                        <ChevronUp size={16}/>
                        See less
                    </div>
                ) : (
                    <div className="flex items-center justify-center gap-1">
                        <ChevronDown size={16}/>
                        See more
                    </div>
                )}
            </div>
        </div>
    )
}

export default DescriptionView;
