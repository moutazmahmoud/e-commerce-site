import { getProduct } from "@/lib/assistant/catalog";
import type { CartEvent, ChatEvent, InsightKind, OrderEvent } from "@/store/analyticsStore";

export type Conversation = {
  id: string;
  at: number;
  question: string;
  locale: "en" | "ar";
  mode: "ai" | "offline";
  kind: InsightKind;
  topic?: string;
  need?: string;
  productIds: string[];
  /** Recommended products the shopper added to the cart from the chat. */
  addedIds: string[];
  /** Order value of chat-added products that were then bought. */
  revenue: number;
  /** True for this browser's own activity, false for sample data. */
  live: boolean;
};

const DAY = 86_400_000;

/**
 * Turns this browser's raw events into conversations. A cart add counts for the
 * latest earlier chat that recommended that product; an order counts for the
 * chat whose product it contains.
 */
export function fromEvents(chats: ChatEvent[], cartAdds: CartEvent[], orders: OrderEvent[]): Conversation[] {
  const convs: Conversation[] = chats.map((c) => ({ ...c, addedIds: [], revenue: 0, live: true }));
  const owner = new Map<string, Conversation>();

  const timeline = [
    ...cartAdds.map((e) => ({ at: e.at, add: e })),
    ...orders.map((e) => ({ at: e.at, order: e })),
  ].sort((a, b) => a.at - b.at);

  for (const step of timeline) {
    if ("add" in step && step.add) {
      const conv = [...convs].reverse().find((c) => c.at <= step.at && c.productIds.includes(step.add.productId));
      if (!conv) continue;
      if (!conv.addedIds.includes(step.add.productId)) conv.addedIds.push(step.add.productId);
      owner.set(step.add.productId, conv);
    } else if ("order" in step && step.order) {
      for (const item of step.order.items) {
        const conv = owner.get(item.productId);
        if (!conv) continue;
        conv.revenue += item.price * item.quantity;
        owner.delete(item.productId);
      }
    }
  }
  return convs;
}

export type IntentKey = `cat.${string}` | `topic.${string}` | "gap" | "chat";

function intentOf(c: Conversation): IntentKey {
  if (c.kind === "products") return `cat.${getProduct(c.productIds[0])?.category ?? "other"}`;
  if (c.kind === "policy") return `topic.${c.topic ?? "other"}`;
  return c.kind;
}

const ratio = (a: number, b: number) => (b ? a / b : 0);

function kpis(list: Conversation[]) {
  const withProducts = list.filter((c) => c.productIds.length);
  return {
    conversations: list.length,
    aiRate: ratio(list.filter((c) => c.mode === "ai").length, list.length),
    cartRate: ratio(withProducts.filter((c) => c.addedIds.length).length, withProducts.length),
    revenue: list.reduce((sum, c) => sum + c.revenue, 0),
  };
}

export type Summary = ReturnType<typeof summarize>;

export function summarize(all: Conversation[], days: number, now: number) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const from = today.getTime() - (days - 1) * DAY;
  const prevFrom = from - days * DAY;

  const current = all.filter((c) => c.at >= from && c.at <= now);
  const previous = all.filter((c) => c.at >= prevFrom && c.at < from);

  const daily = Array.from({ length: days }, (_, i) => ({ start: from + i * DAY, sample: 0, live: 0 }));
  for (const c of current) {
    const day = daily[Math.floor((c.at - from) / DAY)];
    if (day) day[c.live ? "live" : "sample"] += 1;
  }

  const intents = new Map<IntentKey, number>();
  const products = new Map<string, { recommended: number; added: number }>();
  const gaps = new Map<string, { need: string; count: number; last: number; question: string; live: boolean }>();

  for (const c of current) {
    const key = intentOf(c);
    intents.set(key, (intents.get(key) ?? 0) + 1);

    for (const id of c.productIds) {
      const row = products.get(id) ?? { recommended: 0, added: 0 };
      row.recommended += 1;
      if (c.addedIds.includes(id)) row.added += 1;
      products.set(id, row);
    }

    if (c.kind === "gap" && c.need) {
      const k = c.need.trim().toLowerCase();
      const row = gaps.get(k) ?? { need: c.need.trim(), count: 0, last: 0, question: c.question, live: false };
      row.count += 1;
      if (c.at >= row.last) {
        row.last = c.at;
        row.question = c.question;
      }
      row.live ||= c.live;
      gaps.set(k, row);
    }
  }

  return {
    days,
    now: kpis(current),
    before: kpis(previous),
    daily,
    intents: [...intents.entries()]
      .map(([key, count]) => ({ key, count, share: ratio(count, current.length) }))
      .sort((a, b) => b.count - a.count),
    products: [...products.entries()]
      .map(([id, row]) => ({ id, ...row, rate: ratio(row.added, row.recommended) }))
      .sort((a, b) => b.recommended - a.recommended || b.added - a.added)
      .slice(0, 8),
    gaps: [...gaps.values()].sort((a, b) => Number(b.live) - Number(a.live) || b.count - a.count).slice(0, 6),
    recent: [...current].sort((a, b) => b.at - a.at).slice(0, 9),
    liveCount: current.filter((c) => c.live).length,
  };
}
