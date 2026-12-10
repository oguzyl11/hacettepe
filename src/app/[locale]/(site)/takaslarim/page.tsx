import { Suspense } from "react";
import { connection } from "next/server";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { TradesDashboard } from "@/components/trades-dashboard";
import { getMyTradesData } from "@/lib/activity";
import { currentStudent } from "@/lib/current-student";
import { getServerDictionary } from "@/lib/i18n/server";

export default function MyTradesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}
      >
        <TradesBody />
      </Suspense>
    </main>
  );
}

async function TradesBody() {
  await connection();
  const [student, { t }] = await Promise.all([
    currentStudent(),
    getServerDictionary(),
  ]);

  if (!student) {
    return <SignInPrompt title={t.trades.signInTitle} next="/takaslarim" />;
  }

  const { incoming, sent, completed, unavailable } = await getMyTradesData(
    student.id,
  );

  return (
    <div className="space-y-4">
      {unavailable ? (
        <p className="rounded-xl border border-dashed border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          {t.catalog.unavailable}
        </p>
      ) : null}
      <TradesDashboard
        viewerId={student.id}
        incoming={incoming}
        sent={sent}
        completed={completed}
      />
    </div>
  );
}
