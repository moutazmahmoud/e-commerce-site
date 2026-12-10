import { create } from "zustand";
import { persist } from "zustand/middleware";

export type InsightKind = "products" | "policy" | "gap" | "chat";

export type ChatEvent = {
  id: string;
  at: number;
  question: string;
  locale: "en" | "ar";
  mode: "ai" | "offline";
  kind: InsightKind;
  topic?: string;
  need?: string;
  productIds: string[];
};

export type CartEvent = { at: number; productId: string };
export type OrderEvent = { at: number; items: { productId: string; price: number; quantity: number }[] };

type AnalyticsState = {
  chats: ChatEvent[];
  cartAdds: CartEvent[];
  orders: OrderEvent[];
  logChat: (event: ChatEvent) => void;
  logCartAdd: (productId: string) => void;
  logOrder: (items: OrderEvent["items"]) => void;
  clear: () => void;
};

const CAP = 200;

/**
 * This visitor's own activity, kept in the browser. The demo has no database,
 * so the owner dashboard shows sample data plus whatever you do in this browser.
 */
export const useAnalyticsStore = create<AnalyticsState>()(
  persist(
    (set) => ({
      chats: [],
      cartAdds: [],
      orders: [],
      logChat: (event) => set((s) => ({ chats: [...s.chats, event].slice(-CAP) })),
      logCartAdd: (productId) =>
        set((s) => ({ cartAdds: [...s.cartAdds, { at: Date.now(), productId }].slice(-CAP) })),
      logOrder: (items) =>
        set((s) => ({ orders: [...s.orders, { at: Date.now(), items }].slice(-CAP) })),
      clear: () => set({ chats: [], cartAdds: [], orders: [] }),
    }),
    { name: "shopmate-analytics" },
  ),
);
