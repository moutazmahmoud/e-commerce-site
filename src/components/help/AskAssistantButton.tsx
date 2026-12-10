"use client";

import { Sparkles } from "lucide-react";
import { useAssistantStore } from "@/store/assistantStore";

export default function AskAssistantButton({ label }: { label: string }) {
  const setOpen = useAssistantStore((s) => s.setOpen);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-600/20 transition hover:opacity-90"
    >
      <Sparkles className="h-4 w-4" />
      {label}
    </button>
  );
}
