import { NextResponse } from "next/server";
import { getProduct, type Locale } from "@/lib/assistant/catalog";
import { askModel, providerConfig, ProviderError, type ChatMessage, type Trace } from "@/lib/assistant/llm";
import { offlineAnswer } from "@/lib/assistant/offline";

export const runtime = "nodejs";

const PER_VISITOR = Number(process.env.AI_DAILY_LIMIT_PER_VISITOR ?? 25);
const PER_DAY = Number(process.env.AI_DAILY_LIMIT ?? 600);

// Best-effort limits kept in memory. Serverless instances don't share them, so
// the provider's own free-tier limit is the hard cap; these stop casual abuse.
const usage = { day: "", total: 0, visitors: new Map<string, number>() };

function takeQuota(visitor: string) {
  const today = new Date().toISOString().slice(0, 10);
  if (usage.day !== today) {
    usage.day = today;
    usage.total = 0;
    usage.visitors.clear();
  }
  const used = usage.visitors.get(visitor) ?? 0;
  if (used >= PER_VISITOR || usage.total >= PER_DAY) return -1;
  usage.visitors.set(visitor, used + 1);
  usage.total += 1;
  return PER_VISITOR - used - 1;
}

function cleanHistory(input: unknown): ChatMessage[] | null {
  if (!Array.isArray(input) || input.length === 0) return null;
  const messages = input
    .slice(-10)
    .filter(
      (m): m is ChatMessage =>
        (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string",
    )
    .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
  return messages.at(-1)?.role === "user" ? messages : null;
}

/** Pulls [[p12]] tags out of the reply and keeps only real product ids. */
function extractProducts(text: string) {
  const ids: string[] = [];
  const reply = text
    .replace(/\s*\[\[\s*(p\d+)\s*\]\]/g, (_, id: string) => {
      if (getProduct(id) && !ids.includes(id)) ids.push(id);
      return "";
    })
    .replace(/[ \t]+\n/g, "\n")
    .trim();
  return { reply, productIds: ids.slice(0, 4) };
}

/**
 * A one-line summary of the turn for the store dashboard: did the shopper get
 * products, a policy answer, or nothing (a demand gap the owner should see)?
 */
export type Insight = { kind: "products" | "policy" | "gap" | "chat"; topic?: string; need?: string };

function aiInsight(trace: Trace, productIds: string[]): Insight {
  const topic = trace.topics[0];
  if (productIds.length) return { kind: "products", topic };
  if (trace.searches.length) return { kind: "gap", need: trace.searches[0].query };
  if (topic) return { kind: "policy", topic };
  return { kind: "chat" };
}

// Question words around the actual request, so "do you sell perfume?" and
// "perfume" count as the same demand gap.
const FILLER =
  /\b(do|does|you|u|sell|have|has|got|any|is|are|there|i|im|i'm|want|need|looking|for|to|buy|a|an|the|some|please|can|get|me|show|find|we|my)\b|عندكم|عندك|في|فيه|هل|عايز|عاوزة|عاوز|محتاج|ابغى|أريد|اريد|ممكن|لو سمحت|بتبيعوا|تبيعون|يوجد/g;

function needOf(question: string) {
  const need = question
    .toLowerCase()
    .replace(/[?!.,؟،]/g, " ")
    .replace(FILLER, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (need || question).slice(0, 60);
}

function offlineReply(question: string, locale: Locale) {
  const { reply, productIds, kind, ...extra } = offlineAnswer(question, locale);
  const topic = "topic" in extra ? extra.topic : undefined;
  const insight: Insight = { kind, topic, need: kind === "gap" ? needOf(question) : undefined };
  return { reply, productIds, insight };
}

export async function POST(req: Request) {
  let body: { messages?: unknown; locale?: string; context?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const history = cleanHistory(body.messages);
  if (!history) return NextResponse.json({ error: "Send at least one user message" }, { status: 400 });

  const locale: Locale = body.locale === "ar" ? "ar" : "en";
  const context = typeof body.context === "string" ? body.context.slice(0, 120) : undefined;
  const question = history.at(-1)!.content;
  const offline = () => offlineReply(question, locale);

  if (!providerConfig()) {
    return NextResponse.json({ ...offline(), mode: "offline", reason: "no-key" });
  }

  const visitor = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const remaining = takeQuota(visitor);
  if (remaining < 0) {
    return NextResponse.json({ ...offline(), mode: "offline", reason: "limit" });
  }

  try {
    const { text, trace } = await askModel(history, locale, context);
    if (!text) throw new ProviderError(502, "Empty reply");
    const answer = extractProducts(text);
    return NextResponse.json({ ...answer, insight: aiInsight(trace, answer.productIds), mode: "ai", remaining });
  } catch (err) {
    const status = err instanceof ProviderError ? err.status : 500;
    console.error("[assistant] provider error", status, err instanceof Error ? err.message : err);
    return NextResponse.json({
      ...offline(),
      mode: "offline",
      reason: status === 429 ? "limit" : "error",
    });
  }
}
