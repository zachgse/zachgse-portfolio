import Card from "../reusable/Card";

const block = "bg-[#f2f1f6] dark:bg-[#313131]";
const tagWidths = ["w-16", "w-20", "w-24", "w-14", "w-20", "w-16"];
const lineWidths = ["w-full", "w-11/12", "w-full", "w-10/12", "w-2/3"];

// Mirrors ProjectSingleContent + ProjectGallery inside the same fixed-height card as the page:
// back arrow, then gallery (square image, 4 thumbnails at md+) beside title, tags, description and buttons.
const ProjectSingleSkeleton = () => {
    return (
        <Card className="w-full flex flex-col h-[calc(100dvh-8rem)] -mb-14 lg:h-[calc(100dvh-3rem)] lg:-mb-18 overflow-hidden">
            <div aria-hidden="true" className="flex flex-col gap-3 flex-1 min-h-0 overflow-hidden animate-pulse">
                <div className={`${block} size-5 shrink-0 rounded-md`}/>
                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:grid-cols-[480px_minmax(0,1fr)] gap-6 items-start">
                    <div className="flex flex-col gap-3 min-w-0">
                        <div className={`${block} w-full aspect-square rounded-lg border border-gray-300 dark:border-gray-600`}/>
                        <div className="hidden md:grid grid-cols-4 gap-2">
                            {Array.from({ length: 4 }, (_, index) => (
                                <div key={index} className={`${block} w-full aspect-square`}/>
                            ))}
                        </div>
                    </div>
                    <div className="flex flex-col gap-4 min-w-0">
                        <div className={`${block} h-8 w-3/5 rounded-lg`}/>
                        <div className="flex flex-wrap gap-2">
                            {tagWidths.map((width, index) => (
                                <div key={index} className={`${block} ${width} h-6 rounded-md`}/>
                            ))}
                        </div>
                        <div>
                            {lineWidths.map((width, index) => (
                                <div key={index} className="h-[1.625rem] flex items-center">
                                    <div className={`${block} ${width} h-4 rounded`}/>
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                            <div className={`${block} h-10 w-28 rounded-md`}/>
                            <div className={`${block} h-10 w-28 rounded-md`}/>
                        </div>
                    </div>
                </div>
            </div>
        </Card>
    )
}

export default ProjectSingleSkeleton;
