import { Loader2 } from "lucide-react";

export default function WorkforceLoading() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400 py-24">
      <Loader2 className="w-6 h-6 animate-spin" />
      <p className="text-xs">Loading workforce registry…</p>
    </div>
  );
}
