const StatusBadge = ({ active }: { active: boolean }) => (
    <span
        className={
            active
                ? "inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/40 dark:text-green-300"
                : "inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700/60 dark:text-gray-300"
        }
    >
        {active ? "Active" : "Inactive"}
    </span>
)

export default StatusBadge
