import { Suspense } from "react";
import { LocaleLink as Link } from "@/components/locale-link";
import { ArrowLeftRight, Plus, Settings, UserRound } from "lucide-react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { getPendingTradeCount } from "@/lib/activity";
import { SiteNav } from "@/components/site-nav";
import {
  SearchAutocomplete,
  MobileSearchToggle,
} from "@/components/search-autocomplete";
import { LanguageToggle } from "@/components/language-toggle";
import { MobileMenu } from "@/components/mobile-menu";
import { TakastepeMark, TakastepeWordmark } from "@/components/tepeli-logo";
import type { Dictionary } from "@/lib/i18n/types";

export function SiteHeader({ t }: { t: Dictionary }) {
  return (
    <>
      <div className="border-b border-slate-800 bg-slate-900 px-3 py-1.5 text-[11px] text-slate-200 sm:px-4 sm:py-2 sm:text-xs">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2">
          <p className="flex min-w-0 flex-1 items-center gap-2 font-medium">
            <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold tracking-wider text-white">
              {t.home.verifiedBadge}
            </span>
            <span className="truncate">{t.home.verifiedBar}</span>
          </p>
          <Link
            href="/#nasil"
            className="hidden shrink-0 font-medium text-slate-300 hover:text-white sm:inline-block"
          >
            {t.home.howItWorks}
          </Link>
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
        <div className="relative mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3.5 lg:gap-8">
          <Link href="/" className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2.5">
            <TakastepeMark className="size-8 sm:size-10" />
            <span className="flex flex-col leading-tight">
              <TakastepeWordmark className="text-lg sm:text-xl" />
              <span className="hidden text-[10px] font-semibold tracking-wider text-slate-400 uppercase xl:block">
                {t.common.siteTagline}
              </span>
            </span>
          </Link>
          <div className="hidden min-w-0 flex-1 md:block">
            <Suspense
              fallback={
                <div className="h-12 w-full animate-pulse rounded-full bg-slate-100" />
              }
            >
              <SearchAutocomplete />
            </Suspense>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <Suspense fallback={null}>
              <MobileSearchToggle />
            </Suspense>
            <LanguageToggle className="hidden sm:inline-flex" />
            <Suspense
              fallback={
                <Link
                  href="/takaslarim"
                  title={t.common.nav.myTrades}
                  aria-label={t.common.nav.myTrades}
                  className="hidden size-10 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-slate-50 hover:text-primary sm:grid"
                >
                  <ArrowLeftRight className="size-4" />
                </Link>
              }
            >
              <TradesShortcut t={t} />
            </Suspense>
            <Link
              href="/ilan/yeni"
              aria-label={t.common.nav.postFree}
              className="inline-flex size-9 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white shadow-md shadow-primary/25 transition-colors hover:bg-primary/90 sm:h-10 sm:w-auto sm:px-3 lg:px-4"
            >
              <Plus className="size-5" strokeWidth={2.5} />
              <span className="hidden lg:inline">{t.common.nav.postFree}</span>
            </Link>
            <Link
              href="/ayarlar"
              title={t.common.nav.settings}
              aria-label={t.common.nav.settings}
              className="hidden size-10 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-slate-50 hover:text-primary sm:grid"
            >
              <Settings className="size-4" />
            </Link>
            <Suspense
              fallback={
                <div className="size-9 rounded-xl bg-slate-100 sm:h-10 sm:w-10" />
              }
            >
              <AccountChip t={t} />
            </Suspense>
            <Suspense fallback={<MobileMenu />}>
              <MobileMenuWithCount />
            </Suspense>
          </div>
        </div>
        <SiteNav />
      </header>
    </>
  );
}

async function TradesShortcut({ t }: { t: Dictionary }) {
  await connection();
  const session = await auth();
  const pendingCount = session?.user?.id
    ? await getPendingTradeCount(session.user.id)
    : 0;

  return (
    <Link
      href="/takaslarim"
      title={t.common.nav.myTrades}
      aria-label={t.common.nav.myTrades}
      className="relative hidden size-10 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-slate-50 hover:text-primary sm:grid"
    >
      <ArrowLeftRight className="size-4" />
      {pendingCount > 0 ? (
        <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
          {pendingCount > 9 ? "9+" : pendingCount}
        </span>
      ) : null}
    </Link>
  );
}

async function MobileMenuWithCount() {
  await connection();
  const session = await auth();
  const pendingCount = session?.user?.id
    ? await getPendingTradeCount(session.user.id)
    : 0;
  return <MobileMenu pendingTrades={pendingCount} />;
}

async function AccountChip({ t }: { t: Dictionary }) {
  await connection();
  const session = await auth();
  if (!session?.user) {
    return (
      <Link
        href="/giris"
        aria-label={t.common.nav.signIn}
        className="flex size-9 items-center justify-center gap-2 rounded-xl border border-slate-200 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 sm:h-10 sm:w-auto sm:px-2.5 lg:px-3"
      >
        <span className="grid size-7 place-items-center rounded-full border border-slate-200 bg-slate-100 text-slate-500 sm:size-8">
          <UserRound className="size-4" />
        </span>
        <span className="hidden text-left lg:block">
          <span className="block text-xs leading-none font-bold text-slate-900">
            {t.common.nav.signIn}
          </span>
          <span className="mt-0.5 block text-[11px] text-slate-400">
            {t.common.studentAccount}
          </span>
        </span>
      </Link>
    );
  }
  const label = session.user.name?.trim() || t.common.nav.profile;
  return (
    <Link
      href="/profil"
      aria-label={label}
      className="flex size-9 items-center justify-center gap-2 rounded-xl border border-slate-200 transition-colors hover:border-slate-300 hover:bg-slate-50 sm:h-10 sm:w-auto sm:px-2.5 lg:px-3"
    >
      <span className="grid size-7 place-items-center rounded-full bg-secondary text-xs font-bold text-white sm:size-8">
        {label.slice(0, 1).toLocaleUpperCase("tr")}
      </span>
      <span className="hidden max-w-28 text-left lg:block">
        <span className="block truncate text-xs leading-none font-bold text-slate-900">
          {label}
        </span>
        <span className="mt-0.5 block text-[11px] text-slate-400">
          {t.common.nav.profile}
        </span>
      </span>
    </Link>
  );
}
