import { Skeleton } from "@/components/ui/skeleton";

export default function PosLoading() {
  return (
    <div className="grid gap-4 p-4 lg:grid-cols-[1fr_400px]">
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} className="h-56 w-full rounded-xl" />
          ))}
        </div>
      </div>
      <Skeleton className="h-[70vh] w-full rounded-xl" />
    </div>
  );
}
