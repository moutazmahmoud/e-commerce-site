import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { helpDocs } from "@/lib/assistant/knowledge";
import Markdown from "@/components/help/Markdown";
import AskAssistantButton from "@/components/help/AskAssistantButton";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Help" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function HelpPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Help");
  const docs = helpDocs(locale === "ar" ? "ar" : "en");

  return (
    <div className="container mx-auto px-4 py-12">
      <header className="mx-auto mb-10 max-w-3xl text-center">
        <h1 className="text-3xl font-black tracking-tight text-zinc-900 md:text-4xl dark:text-white">{t("title")}</h1>
        <p className="mt-3 text-zinc-500 dark:text-zinc-400">{t("subtitle")}</p>
        <div className="mt-6">
          <AskAssistantButton label={t("ask")} />
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[220px_1fr]">
        <nav aria-label={t("onThisPage")} className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-xs font-black uppercase tracking-widest text-zinc-400">{t("onThisPage")}</p>
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {docs.map((d) => (
              <li key={d.slug}>
                <a
                  href={`#${d.slug}`}
                  className="block rounded-full border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 transition hover:border-blue-500 hover:text-blue-600 lg:rounded-xl lg:border-transparent dark:border-zinc-800 dark:text-zinc-300 dark:hover:text-blue-400"
                >
                  {d.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-6">
          {docs.map((d) => (
            <article
              key={d.slug}
              id={d.slug}
              className="scroll-mt-24 rounded-3xl border border-zinc-200 bg-white p-6 target:ring-2 target:ring-blue-500 md:p-8 dark:border-zinc-800 dark:bg-zinc-900/50"
            >
              <h2 className="mb-4 text-xl font-black text-zinc-900 dark:text-white">{d.title}</h2>
              <Markdown text={d.body} idPrefix={d.slug} />
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
