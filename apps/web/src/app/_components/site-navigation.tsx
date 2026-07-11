"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils.ts";

export type SiteNavItem = {
  href: "/" | `/${string}`;
  label: string;
};

export const siteNavItems: readonly SiteNavItem[] = [
  { href: "/insider-trades", label: "내부자 매수·매도" },
  { href: "/investor-flows", label: "시장 수급" },
  { href: "/hormuz-live", label: "호르무즈 해협 실시간" },
];

export function SiteNavigation() {
  const pathname = usePathname() ?? "/";

  return (
    <nav aria-label="사이트 내비게이션" className="flex shrink-0 items-center gap-5 text-sm font-semibold">
      {siteNavItems.map((item) => {
        const isActive = isActiveNavItem(pathname, item.href);

        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative flex h-12 items-center whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
              "after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-foreground after:opacity-0 after:transition-opacity",
              isActive && "text-foreground after:opacity-100",
            )}
            href={item.href}
            key={item.href}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function isActiveNavItem(pathname: string, href: SiteNavItem["href"]): boolean {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`) || (pathname === "/" && href === "/insider-trades");
}
