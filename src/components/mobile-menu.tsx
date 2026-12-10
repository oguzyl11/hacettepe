"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, HelpCircle, LayoutList, Menu, Settings, X } from "lucide-react";
import { LocaleLink as Link } from "@/components/locale-link";
import { LanguageToggle } from "@/components/language-toggle";
import { useTranslation } from "@/lib/i18n/context";

export function MobileMenu({ pendingTrades = 0 }: { pendingTrades?: number }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative sm:hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={t.common.nav.menu}
        className="relative grid size-9 place-items-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-primary"
      >
        {open ? <X className="size-4" /> : <Menu className="size-4" />}
        {pendingTrades > 0 && !open ? (
          <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
            {pendingTrades > 9 ? "9+" : pendingTrades}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute top-full right-0 z-50 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-black/5">
          <div className="space-y-1">
            <Link
              href="/takaslarim"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-2.5">
                <ArrowLeftRight className="size-4 text-primary" />
                {t.common.nav.myTrades}
              </span>
              {pendingTrades > 0 ? (
                <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white">
                  {pendingTrades}
                </span>
              ) : null}
            </Link>
            <Link
              href="/ilanlarim"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <LayoutList className="size-4 text-slate-500" />
              {t.common.nav.myListings}
            </Link>
            <Link
              href="/ayarlar"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Settings className="size-4 text-slate-500" />
              {t.common.nav.settings}
            </Link>
            <Link
              href="/#nasil"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <HelpCircle className="size-4 text-slate-500" />
              {t.home.howItWorks}
            </Link>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-slate-100 px-3 pt-2.5 pb-1">
            <span className="text-xs font-medium text-slate-500">
              {t.common.language}
            </span>
            <LanguageToggle />
          </div>
        </div>
      ) : null}
    </div>
  );
}
