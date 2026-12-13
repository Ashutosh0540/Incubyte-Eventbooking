import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export function BentoGrid({ className, children }: { className?: string; children?: ReactNode }) {
  return <div className={cn("mx-auto grid max-w-7xl grid-cols-1 gap-4 md:auto-rows-[18rem] md:grid-cols-3", className)}>{children}</div>;
}

export function BentoGridItem({ className, children }: { className?: string; children?: ReactNode }) {
  return <div className={cn("group/bento row-span-1 flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-4 transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none", className)}>{children}</div>;
}
