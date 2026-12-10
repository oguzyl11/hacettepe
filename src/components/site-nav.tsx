"use client";

import { Suspense } from "react";
import { LocaleLink as Link } from "@/components/locale-link";
import { stripLocalePrefix } from "@/lib/locale";
import { LayoutGrid } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { categories, getCategoryLabel } from "@/lib/labels";
import { useTranslation } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export function SiteNav() {
  return (
    <Suspense fallback={<div className="h-11 border-t border-slate-100 bg-white" />}>
      <CategoryStrip />
    </Suspense>
  );
}

function CategoryStrip() {
  const pathname = stripLocalePrefix(usePathname());
  const params = useSearchParams();
  const { locale, t } = useTranslation();
  if (pathname.startsWith("/ilan/")) return null;
  const activeCategory = pathname === "/" ? params.get("kategori") : null;
  const myListings = pathname === "/ilanlarim";
  const myTrades = pathname === "/takaslarim";

  return (
    <nav className="overflow-x-auto border-t border-slate-100 bg-white">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-1 px-3 py-2 text-xs font-medium whitespace-nowrap text-slate-600 sm:px-6 sm:py-2.5">
        <Link
          href="/"
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 sm:px-3",
            !activeCategory && pathname === "/"
              ? "bg-primary/10 font-bold text-primary"
              : "hover:bg-slate-100 hover:text-slate-900",
          )}
        >
          <LayoutGrid className="size-3.5" />
          {t.home.allShowcase}
        </Link>
        {categories.map((category) => (
          <Link
            key={category}
            href={`/?kategori=${category}`}
            className={cn(
              "shrink-0 rounded-lg px-2.5 py-1.5 sm:px-3",
              activeCategory === category
                ? "bg-primary/10 font-bold text-primary"
                : "hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            {getCategoryLabel(category, locale)}
          </Link>
        ))}
        <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
          <Link
            href="/takaslarim"
            className={cn(
              "shrink-0 rounded-lg px-2.5 py-1.5 font-semibold sm:px-3",
              myTrades
                ? "bg-primary/10 text-primary"
                : "text-slate-700 hover:bg-slate-100",
            )}
          >
            {t.common.nav.myTrades}
          </Link>
          <Link
            href="/ilanlarim"
            className={cn(
              "shrink-0 rounded-lg px-2.5 py-1.5 font-semibold sm:px-3",
              myListings
                ? "bg-primary/10 text-primary"
                : "text-slate-700 hover:bg-slate-100",
            )}
          >
            {t.common.nav.myListings}
          </Link>
        </div>
      </div>
    </nav>
  );
}
