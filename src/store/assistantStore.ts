import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type AssistantMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  productIds?: string[];
  /** Help-center articles the answer was based on. */
  sources?: { slug: string; title: string }[];
  mode?: "ai" | "offline";
  reason?: "no-key" | "limit" | "error";
};

type AssistantState = {
  open: boolean;
  messages: AssistantMessage[];
  /** A question queued by another part of the page (hero search, product page). */
  pending: string | null;
  context: string | null;
  setOpen: (open: boolean) => void;
  ask: (question: string, context?: string) => void;
  takePending: () => string | null;
  push: (message: AssistantMessage) => void;
  reset: () => void;
};

export const useAssistantStore = create<AssistantState>()(
  persist(
    (set, get) => ({
      open: false,
      messages: [],
      pending: null,
      context: null,
      setOpen: (open) => set({ open }),
      ask: (question, context) => set({ open: true, pending: question, context: context ?? null }),
      takePending: () => {
        const q = get().pending;
        if (q) set({ pending: null });
        return q;
      },
      push: (message) => set((s) => ({ messages: [...s.messages, message].slice(-30) })),
      reset: () => set({ messages: [], context: null }),
    }),
    {
      name: "shopmate-assistant",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ messages: s.messages }),
    },
  ),
);
