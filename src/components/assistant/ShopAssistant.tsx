"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { BookOpen, Check, Loader2, RotateCcw, SendHorizonal, ShoppingCart, Sparkles, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import products from "@/data/products.json";
import type { Product } from "@/types/product";
import { useCartStore } from "@/store/cartStore";
import { useAssistantStore, type AssistantMessage } from "@/store/assistantStore";
import { useAnalyticsStore } from "@/store/analyticsStore";

const catalog = products as Product[];
const uid = () => Math.random().toString(36).slice(2, 10);

/** Renders the small subset of markdown the model uses: **bold** and "- " lists. */
function RichText({ text }: { text: string }) {
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={i} className="font-semibold text-zinc-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      ) : (
        part
      ),
    );
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`l${blocks.length}`} className="my-1 list-disc space-y-1 ps-5">
          {list.map((item, i) => (
            <li key={i}>{inline(item)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const item = line.match(/^(?:[-*•]|\d+\.)\s+(.*)/);
    if (item) {
      list.push(item[1]);
      continue;
    }
    flush();
    if (line) blocks.push(<p key={`p${blocks.length}`}>{inline(line)}</p>);
  }
  flush();
  return <div className="space-y-2">{blocks}</div>;
}

function useTypewriter(text: string, active: boolean) {
  const [shown, setShown] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active) return;
    const step = Math.max(2, Math.ceil(text.length / 90));
    const timer = setInterval(() => {
      setShown((n) => {
        const next = Math.min(text.length, n + step);
        if (next >= text.length) clearInterval(timer);
        return next;
      });
    }, 16);
    return () => clearInterval(timer);
  }, [text, active]);
  return { visible: text.slice(0, shown), done: shown >= text.length };
}

function ProductChip({ product }: { product: Product }) {
  const locale = useLocale();
  const t = useTranslations("Assistant");
  const addItem = useCartStore((s) => s.addItem);
  const logCartAdd = useAnalyticsStore((s) => s.logCartAdd);
  const [added, setAdded] = useState(false);
  const name = locale === "ar" ? product.name_ar : product.name_en;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-2 pe-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <Link
        href={`/product/${product.id}`}
        className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800"
      >
        <Image src={product.image} alt={name} fill sizes="56px" className="object-cover" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          href={`/product/${product.id}`}
          className="line-clamp-1 text-sm font-semibold text-zinc-900 hover:text-blue-600 dark:text-white"
        >
          {name}
        </Link>
        <p className="text-sm font-bold text-blue-600 dark:text-blue-400">${product.price.toFixed(2)}</p>
      </div>
      <button
        type="button"
        disabled={!product.inStock || added}
        onClick={() => {
          addItem(product);
          logCartAdd(product.id);
          setAdded(true);
          setTimeout(() => setAdded(false), 1800);
        }}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-zinc-900 px-3 text-xs font-bold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:bg-zinc-300 dark:bg-white dark:text-zinc-900 dark:hover:bg-blue-400 dark:disabled:bg-zinc-700"
      >
        {added ? <Check className="h-3.5 w-3.5" /> : <ShoppingCart className="h-3.5 w-3.5" />}
        {!product.inStock ? t("soldOut") : added ? t("added") : t("add")}
      </button>
    </div>
  );
}

function Bubble({ message, animate, onDone }: { message: AssistantMessage; animate: boolean; onDone: () => void }) {
  const t = useTranslations("Assistant");
  const { visible, done } = useTypewriter(message.content, animate);
  useEffect(() => {
    if (animate && done) onDone();
  }, [animate, done, onDone]);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-ee-md bg-blue-600 px-4 py-2.5 text-sm leading-relaxed text-white">
          {message.content}
        </div>
      </div>
    );
  }

  const items = (message.productIds ?? [])
    .map((id) => catalog.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div className="flex gap-2.5">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white">
        <Sparkles className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="rounded-3xl rounded-ss-md bg-zinc-100 px-4 py-2.5 text-sm leading-relaxed text-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200">
          <RichText text={visible} />
        </div>
        {done && items.length > 0 && (
          <div className="space-y-2 animate-in fade-in slide-in-from-bottom-1 duration-300">
            {items.map((p) => (
              <ProductChip key={p.id} product={p} />
            ))}
          </div>
        )}
        {done && (message.sources?.length ?? 0) > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-1 animate-in fade-in duration-300">
            <span className="text-[11px] font-medium text-zinc-400">{t("sources")}</span>
            {message.sources!.map((s) => (
              <Link
                key={s.slug}
                href={`/help#${s.slug}`}
                onClick={() => useAssistantStore.getState().setOpen(false)}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition hover:border-blue-500 hover:text-blue-600 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-blue-400"
              >
                <BookOpen className="h-3 w-3" />
                {s.title}
              </Link>
            ))}
          </div>
        )}
        {done && message.mode === "offline" && message.reason && (
          <p className="px-1 text-[11px] text-zinc-400">{t(`offline.${message.reason}`)}</p>
        )}
      </div>
    </div>
  );
}

export default function ShopAssistant() {
  const t = useTranslations("Assistant");
  const locale = useLocale();
  const { open, setOpen, messages, push, reset, takePending, pending, context } = useAssistantStore();
  const logChat = useAnalyticsStore((s) => s.logChat);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [animating, setAnimating] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const send = useCallback(
    async (text: string, ctx?: string | null) => {
      const question = text.trim().slice(0, 500);
      if (!question || loading) return;
      const userMsg: AssistantMessage = { id: uid(), role: "user", content: question };
      push(userMsg);
      setInput("");
      setLoading(true);
      try {
        const history = [...useAssistantStore.getState().messages]
          .slice(-10)
          .map(({ role, content }) => ({ role, content }));
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history, locale, context: ctx ?? undefined }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        const reply: AssistantMessage = {
          id: uid(),
          role: "assistant",
          content: data.reply || t("error"),
          productIds: data.productIds,
          sources: Array.isArray(data.sources) ? data.sources : undefined,
          mode: data.mode,
          reason: data.reason,
        };
        setAnimating(reply.id);
        push(reply);
        if (data.insight) {
          logChat({
            id: reply.id,
            at: Date.now(),
            question,
            locale: locale === "ar" ? "ar" : "en",
            mode: data.mode === "ai" ? "ai" : "offline",
            kind: data.insight.kind,
            topic: data.insight.topic,
            need: data.insight.need,
            productIds: data.productIds ?? [],
          });
        }
      } catch {
        push({ id: uid(), role: "assistant", content: t("error") });
      } finally {
        setLoading(false);
      }
    },
    [loading, locale, push, t, logChat],
  );

  // Questions queued from the hero or a product page.
  useEffect(() => {
    if (!open || !pending || loading) return;
    const q = takePending();
    if (q) send(q, useAssistantStore.getState().context);
  }, [open, pending, loading, takePending, send]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 150);
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const follow = () => el.scrollTo({ top: el.scrollHeight });
    follow();
    const obs = new MutationObserver(follow);
    obs.observe(el, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, [open]);

  const suggestions = [t("s1"), t("s2"), t("s3"), t("s4")];

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group fixed bottom-5 end-5 z-[60] flex h-14 items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 ps-4 pe-5 text-sm font-bold text-white shadow-2xl shadow-blue-600/40 transition hover:scale-[1.03] active:scale-95"
          aria-label={t("open")}
        >
          <span className="relative flex h-6 w-6 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-white/30" />
            <Sparkles className="relative h-5 w-5" />
          </span>
          <span className="hidden sm:inline">{t("open")}</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label={t("title")}
          className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-white shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300 dark:bg-zinc-950 sm:inset-auto sm:bottom-5 sm:end-5 sm:h-[min(640px,calc(100dvh-2.5rem))] sm:w-[400px] sm:rounded-[1.75rem] sm:border sm:border-zinc-200 dark:sm:border-zinc-800"
        >
          <header className="relative flex items-center gap-3 overflow-hidden bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-3.5 text-white">
            <div className="pointer-events-none absolute -end-10 -top-16 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-base font-bold leading-tight">{t("title")}</p>
              <p className="truncate text-xs text-white/75">{t("subtitle")}</p>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={reset}
                className="rounded-full p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
                aria-label={t("reset")}
                title={t("reset")}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
              aria-label={t("close")}
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-5">
            {messages.length === 0 && !loading && (
              <div className="space-y-5">
                <div className="flex gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div className="rounded-3xl rounded-ss-md bg-zinc-100 px-4 py-3 text-sm leading-relaxed text-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200">
                    <p className="font-semibold text-zinc-900 dark:text-white">{t("welcomeTitle")}</p>
                    <p className="mt-1">{t("welcome")}</p>
                  </div>
                </div>
                <div className="space-y-2 ps-9">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">{t("try")}</p>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => send(s)}
                        className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-start text-xs font-medium text-zinc-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {messages.map((m) => (
              <Bubble
                key={m.id}
                message={m}
                animate={m.id === animating}
                onDone={() => setAnimating((cur) => (cur === m.id ? null : cur))}
              />
            ))}

            {loading && (
              <div className="flex items-center gap-2.5" aria-live="polite">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div className="flex items-center gap-1 rounded-3xl bg-zinc-100 px-4 py-3 dark:bg-zinc-800/80">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400"
                      style={{ animationDelay: `${i * 120}ms` }}
                    />
                  ))}
                  <span className="sr-only">{t("thinking")}</span>
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input, context);
            }}
            className="border-t border-zinc-100 p-3 dark:border-zinc-800"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 p-1.5 ps-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10 dark:border-zinc-800 dark:bg-zinc-900">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={500}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input, context);
                  }
                }}
                placeholder={t("placeholder")}
                className="max-h-28 min-h-9 flex-1 resize-none bg-transparent py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-white"
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:bg-zinc-300 dark:disabled:bg-zinc-700"
                aria-label={t("send")}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <SendHorizonal className="h-4 w-4 rtl:rotate-180" />
                )}
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-zinc-400">{t("disclaimer")}</p>
          </form>
        </section>
      )}
    </>
  );
}
