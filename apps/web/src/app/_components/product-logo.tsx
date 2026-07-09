import Link from "next/link";
import { cn } from "@/lib/utils.ts";

export function ProductLogo({ className }: { className?: string }) {
  return (
    <Link
      aria-label="고점탐정 홈"
      className={cn(
        "inline-flex h-12 shrink-0 items-center gap-1.5 text-foreground transition-opacity hover:opacity-80",
        className,
      )}
      href="/"
    >
      <span
        aria-hidden="true"
        className="size-6 shrink-0 bg-current [mask:url('/logo.svg')_center/contain_no-repeat] [-webkit-mask:url('/logo.svg')_center/contain_no-repeat]"
      />
      <span className="text-lg font-extrabold leading-none tracking-normal">고점탐정</span>
    </Link>
  );
}
