"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Sparkles, ArrowRight } from "lucide-react";
import { useAssistantStore } from "@/store/assistantStore";

export default function HeroAskBar() {
  const t = useTranslations("Hero");
  const ask = useAssistantStore((s) => s.ask);
  const [value, setValue] = useState("");

  const submit = (text: string) => {
    const q = text.trim();
    if (q) ask(q);
    setValue("");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(value || t("askPlaceholder").replace(/^(e\.g\.|مثال:)\s*/, ""));
      }}
      className="group relative flex w-full max-w-xl items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-violet-600 p-[1.5px] shadow-2xl shadow-blue-600/20"
    >
      <div className="flex w-full items-center gap-3 rounded-[0.9rem] bg-white py-2 pe-2 ps-4 dark:bg-zinc-950">
        <Sparkles className="h-5 w-5 shrink-0 text-violet-500" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={300}
          placeholder={t("askPlaceholder")}
          aria-label={t("askPlaceholder")}
          className="min-w-0 flex-1 bg-transparent text-base text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-white"
        />
        <button
          type="submit"
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-zinc-900 px-5 text-sm font-bold text-white transition hover:bg-blue-600 dark:bg-white dark:text-zinc-900 dark:hover:bg-blue-400"
        >
          {t("askButton")}
          <ArrowRight className="h-4 w-4 rtl:rotate-180" />
        </button>
      </div>
    </form>
  );
}
