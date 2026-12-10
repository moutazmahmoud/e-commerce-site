"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  MessageSquareText,
  PackageSearch,
  RotateCcw,
  ShoppingCart,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";
import { getProduct } from "@/lib/assistant/catalog";
import { demoConversations } from "@/lib/dashboard/demo";
import { fromEvents, summarize, type Conversation, type Summary } from "@/lib/dashboard/metrics";
import { useAnalyticsStore } from "@/store/analyticsStore";
import { useAssistantStore } from "@/store/assistantStore";

const RANGES = [7, 30] as const;

function useFormat() {
  const locale = useLocale();
  const tag = `${locale}-u-nu-latn`;
  return useMemo(
    () => ({
      int: (n: number) => new Intl.NumberFormat(tag).format(n),
      pct: (n: number) => new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 0 }).format(n),
      usd: (n: number) =>
        new Intl.NumberFormat(tag, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n),
      day: (t: number) => new Intl.DateTimeFormat(tag, { day: "numeric", month: "short" }).format(t),
      ago: (t: number, now: number) => {
        const rtf = new Intl.RelativeTimeFormat(tag, { numeric: "auto" });
        const min = Math.round((t - now) / 60_000);
        if (Math.abs(min) < 60) return rtf.format(min, "minute");
        const h = Math.round(min / 60);
        if (Math.abs(h) < 24) return rtf.format(h, "hour");
        return rtf.format(Math.round(h / 24), "day");
      },
    }),
    [tag],
  );
}

function Card({ title, subtitle, children, className = "" }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6 ${className}`}>
      <h2 className="font-heading text-base font-bold text-zinc-900 dark:text-white">{title}</h2>
      {subtitle && <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Kpi({
  icon,
  label,
  value,
  hint,
  change,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  change: number | null;
}) {
  const t = useTranslations("Dashboard");
  const fmt = useFormat();
  return (
    <div className="rounded-3xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
          {icon}
        </span>
      </div>
      <p className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">{value}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {change !== null && (
          <span
            className={`inline-flex items-center gap-0.5 font-bold ${change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
          >
            {change >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {fmt.pct(Math.abs(change))}
          </span>
        )}
        <span className="text-zinc-400">{change !== null ? t("vsPrevious") : hint}</span>
      </div>
    </div>
  );
}

function DailyChart({ summary }: { summary: Summary }) {
  const t = useTranslations("Dashboard");
  const fmt = useFormat();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(4, ...summary.daily.map((d) => d.sample + d.live));
  const top = Math.ceil(max / 4) * 4;
  const labelEvery = summary.days > 10 ? 5 : 1;
  const hasLive = summary.liveCount > 0;

  return (
    <div>
      {hasLive && (
        <div className="mb-4 flex items-center gap-4 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
            {t("chart.sample")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-violet-600 dark:bg-violet-400" />
            {t("chart.you")}
          </span>
        </div>
      )}
      <div className="flex gap-3">
        <div className="flex h-48 flex-col justify-between pb-0 text-end text-[11px] tabular-nums text-zinc-400">
          {[top, top / 2, 0].map((v) => (
            <span key={v} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {fmt.int(v)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-48">
            {[0, 50, 100].map((p) => (
              <div
                key={p}
                className={`absolute inset-x-0 border-t ${p === 100 ? "border-zinc-300 dark:border-zinc-700" : "border-dashed border-zinc-100 dark:border-zinc-800"}`}
                style={{ top: `${p}%` }}
              />
            ))}
          </div>
          <div className="relative flex h-48 items-end gap-[2px]" onMouseLeave={() => setHover(null)}>
            {summary.daily.map((d, i) => {
              const total = d.sample + d.live;
              return (
                <div
                  key={d.start}
                  className="group relative flex h-full flex-1 cursor-default flex-col justify-end"
                  onMouseEnter={() => setHover(i)}
                >
                  {d.live > 0 && (
                    <div
                      className="mx-auto w-full max-w-7 rounded-t-[4px] border-b-2 border-white bg-violet-600 dark:border-zinc-900 dark:bg-violet-400"
                      style={{ height: `${(d.live / top) * 100}%` }}
                    />
                  )}
                  <div
                    className={`mx-auto w-full max-w-7 bg-blue-500 transition-opacity ${d.live > 0 ? "" : "rounded-t-[4px]"} ${hover !== null && hover !== i ? "opacity-40" : ""}`}
                    style={{ height: `${(d.sample / top) * 100}%` }}
                  />
                  {hover === i && (
                    <div
                      className={`pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-xl bg-zinc-900 px-3 py-2 text-xs text-white shadow-xl dark:bg-white dark:text-zinc-900 ${i > summary.days / 2 ? "end-0" : "start-0"}`}
                    >
                      <p className="font-semibold">{fmt.day(d.start)}</p>
                      <p>{t("chart.tooltip", { count: total })}</p>
                      {d.live > 0 && <p className="text-violet-300 dark:text-violet-700">{t("chart.tooltipYou", { count: d.live })}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-[2px] text-[11px] text-zinc-400">
            {summary.daily.map((d, i) => (
              <div key={d.start} className="relative h-4 flex-1">
                {(summary.days - 1 - i) % labelEvery === 0 && (
                  <span className="absolute start-1/2 top-0 -translate-x-1/2 whitespace-nowrap rtl:translate-x-1/2">
                    {fmt.day(d.start)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function YouTag() {
  const t = useTranslations("Dashboard");
  return (
    <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
      {t("you")}
    </span>
  );
}

function productName(id: string, locale: string) {
  const p = getProduct(id);
  return p ? (locale === "ar" ? p.name_ar : p.name_en) : id;
}

function KindBadge({ c }: { c: Conversation }) {
  const t = useTranslations("Dashboard");
  const styles: Record<Conversation["kind"], string> = {
    products: "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
    policy: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    gap: "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300",
    chat: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
  };
  const label =
    c.kind === "products"
      ? t("kind.products", { count: c.productIds.length })
      : c.kind === "policy"
        ? t(`intent.topic.${c.topic ?? "other"}`)
        : t(`kind.${c.kind}`);
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles[c.kind]}`}>{label}</span>;
}

export default function Dashboard() {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  const fmt = useFormat();
  const { chats, cartAdds, orders, clear } = useAnalyticsStore();
  const openAssistant = useAssistantStore((s) => s.setOpen);
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [now, setNow] = useState<number | null>(null);

  // Rendered on the client only: the data depends on the clock and this browser.
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const dayKey = now === null ? 0 : Math.floor(now / 86_400_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sample = useMemo(() => (now ? demoConversations(now) : []), [dayKey]);
  const summary = useMemo(() => {
    if (!now) return null;
    const live = fromEvents(chats, cartAdds, orders);
    // A chat that just happened may be newer than the last clock tick.
    const at = Math.max(now, ...live.map((c) => c.at));
    return summarize([...sample, ...live], days, at);
  }, [sample, chats, cartAdds, orders, days, now]);

  if (!summary || now === null) {
    return <div className="container mx-auto min-h-[70vh] px-4 py-10" />;
  }

  const change = (a: number, b: number) => (b ? (a - b) / b : null);
  const maxIntent = Math.max(1, ...summary.intents.map((i) => i.count));
  const maxGap = Math.max(1, ...summary.gaps.map((g) => g.count));

  return (
    <main className="min-h-screen bg-zinc-50 pb-20 dark:bg-zinc-950">
      <div className="container mx-auto px-4 py-8 sm:py-10">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Sparkles className="h-3.5 w-3.5" />
              {t("eyebrow")}
            </p>
            <h1 className="mt-1 font-heading text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
              {t("title")}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">{t("subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            {summary.liveCount > 0 && (
              <button
                type="button"
                onClick={clear}
                className="flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-200/60 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("reset")}
              </button>
            )}
            <div role="tablist" aria-label={t("range")} className="flex rounded-full border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={days === r}
                  onClick={() => setDays(r)}
                  className={`h-7 rounded-full px-3 text-xs font-bold transition ${days === r ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"}`}
                >
                  {t("days", { count: r })}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Data note + try it */}
        <div className="mt-6 flex flex-col gap-3 rounded-3xl border border-violet-200 bg-gradient-to-r from-blue-50 to-violet-50 p-4 dark:border-violet-500/20 dark:from-blue-500/5 dark:to-violet-500/10 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            <span className="font-semibold text-zinc-900 dark:text-white">{t("note.title")}</span> {t("note.text")}
          </p>
          <button
            type="button"
            onClick={() => openAssistant(true)}
            className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-4 text-sm font-bold text-white shadow-lg shadow-violet-600/20 transition hover:scale-[1.02] active:scale-95"
          >
            <Sparkles className="h-4 w-4" />
            {t("note.button")}
          </button>
        </div>

        {/* KPIs */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi
            icon={<MessageSquareText className="h-4.5 w-4.5" />}
            label={t("kpi.conversations")}
            value={fmt.int(summary.now.conversations)}
            hint=""
            change={change(summary.now.conversations, summary.before.conversations)}
          />
          <Kpi
            icon={<Bot className="h-4.5 w-4.5" />}
            label={t("kpi.aiRate")}
            value={fmt.pct(summary.now.aiRate)}
            hint={t("kpi.aiRateHint")}
            change={null}
          />
          <Kpi
            icon={<ShoppingCart className="h-4.5 w-4.5" />}
            label={t("kpi.cartRate")}
            value={fmt.pct(summary.now.cartRate)}
            hint={t("kpi.cartRateHint")}
            change={null}
          />
          <Kpi
            icon={<Wallet className="h-4.5 w-4.5" />}
            label={t("kpi.revenue")}
            value={fmt.usd(summary.now.revenue)}
            hint=""
            change={change(summary.now.revenue, summary.before.revenue)}
          />
        </div>

        {/* Chart */}
        <Card title={t("chart.title")} subtitle={t("chart.subtitle")} className="mt-6">
          <DailyChart summary={summary} />
        </Card>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* What shoppers ask for */}
          <Card title={t("intents.title")} subtitle={t("intents.subtitle")}>
            <ul className="space-y-3.5">
              {summary.intents.slice(0, 7).map((i) => (
                <li key={i.key}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className={`font-medium ${i.key === "gap" ? "text-amber-700 dark:text-amber-400" : "text-zinc-700 dark:text-zinc-300"}`}>
                      {t(`intent.${i.key}`)}
                    </span>
                    <span className="tabular-nums text-zinc-500">
                      {fmt.int(i.count)} <span className="text-zinc-400">· {fmt.pct(i.share)}</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className={`h-2 rounded-full ${i.key === "gap" ? "bg-amber-500" : "bg-blue-500"}`}
                      style={{ width: `${(i.count / maxIntent) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {/* Demand gaps */}
          <Card title={t("gaps.title")} subtitle={t("gaps.subtitle")}>
            {summary.gaps.length === 0 ? (
              <p className="text-sm text-zinc-500">{t("gaps.empty")}</p>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {summary.gaps.map((g) => (
                  <li key={g.need} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
                      <PackageSearch className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold capitalize text-zinc-900 dark:text-white">
                        <span className="truncate">{g.need}</span>
                        {g.live && <YouTag />}
                      </p>
                      <p className="truncate text-xs text-zinc-500">
                        “<bdi>{g.question}</bdi>”
                      </p>
                    </div>
                    <div className="w-24 shrink-0 text-end">
                      <p className="text-sm font-bold tabular-nums text-zinc-900 dark:text-white">{t("gaps.asked", { count: g.count })}</p>
                      <div className="mt-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <div className="ms-auto h-1.5 rounded-full bg-amber-500" style={{ width: `${(g.count / maxGap) * 100}%` }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          {/* Products */}
          <Card title={t("products.title")} subtitle={t("products.subtitle")} className="lg:col-span-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-zinc-400">
                  <th className="pb-2 text-start font-semibold">{t("products.product")}</th>
                  <th className="pb-2 text-end font-semibold">{t("products.recommended")}</th>
                  <th className="pb-2 text-end font-semibold">{t("products.added")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {summary.products.map((p) => {
                  const product = getProduct(p.id);
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 pe-2">
                        <div className="flex items-center gap-3">
                          <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800">
                            {product && <Image src={product.image} alt="" fill sizes="36px" className="object-cover" />}
                          </span>
                          <span className="line-clamp-1 font-medium text-zinc-800 dark:text-zinc-200">
                            {productName(p.id, locale)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 text-end tabular-nums text-zinc-600 dark:text-zinc-400">{fmt.int(p.recommended)}</td>
                      <td className="py-2.5 text-end tabular-nums">
                        <span className="font-semibold text-zinc-900 dark:text-white">{fmt.int(p.added)}</span>{" "}
                        <span className="text-xs text-zinc-400">{fmt.pct(p.rate)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* Recent questions */}
          <Card title={t("recent.title")} subtitle={t("recent.subtitle")} className="lg:col-span-3">
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {summary.recent.map((c) => (
                <li key={c.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${c.mode === "ai" ? "bg-gradient-to-br from-blue-600 to-violet-600 text-white" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"}`}
                    title={c.mode === "ai" ? t("recent.ai") : t("recent.quick")}
                  >
                    {c.mode === "ai" ? <Sparkles className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium text-zinc-900 dark:text-white">
                      <bdi>{c.question}</bdi>
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {c.live && <YouTag />}
                      <KindBadge c={c} />
                      {c.addedIds.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                          <ShoppingCart className="h-3 w-3" />
                          {t("recent.addedToCart")}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-zinc-400">{fmt.ago(c.at, now)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </main>
  );
}
