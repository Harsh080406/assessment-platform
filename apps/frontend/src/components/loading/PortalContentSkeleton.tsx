export default function PortalContentSkeleton() {
  return (
    <div
      className="w-full space-y-6 animate-pulse"
      role="status"
      aria-label="Loading section content"
    >
      {/* Header Skeleton */}
      <div className="space-y-2">
        <div className="h-7 w-52 bg-slate-200/80 rounded-lg" />
        <div className="h-4 w-80 max-w-full bg-slate-200/60 rounded-md" />
      </div>

      {/* Stat / Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3"
          >
            <div className="h-3.5 w-24 bg-slate-200/80 rounded" />
            <div className="h-7 w-16 bg-slate-200 rounded-md" />
            <div className="h-3 w-32 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      {/* Main Content Card Skeleton */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="h-8 w-64 max-w-full bg-slate-200/70 rounded-lg" />
          <div className="h-8 w-36 bg-slate-100 rounded-lg hidden sm:block" />
        </div>
        <div className="divide-y divide-[#F1F5F9]">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="p-4 flex items-center justify-between gap-4"
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="h-4 w-48 max-w-[60%] bg-slate-200/80 rounded" />
                <div className="h-3 w-72 max-w-[85%] bg-slate-100 rounded" />
              </div>
              <div className="h-7 w-24 bg-slate-200/70 rounded-lg shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
