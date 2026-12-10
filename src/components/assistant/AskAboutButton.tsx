"use client";

import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { useAssistantStore } from "@/store/assistantStore";

export default function AskAboutButton({ name }: { name: string }) {
  const t = useTranslations("Assistant");
  const ask = useAssistantStore((s) => s.ask);
  return (
    <button
      type="button"
      onClick={() => ask(t("askAboutPrompt", { name }), name)}
      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-gradient-to-r from-blue-50 to-violet-50 px-5 py-3.5 text-sm font-bold text-violet-700 transition hover:border-violet-400 dark:border-violet-500/30 dark:from-blue-500/10 dark:to-violet-500/10 dark:text-violet-300"
    >
      <Sparkles className="h-4 w-4" />
      {t("askAbout")}
    </button>
  );
}
