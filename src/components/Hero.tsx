import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import CategoryStack from "./CategorySlider";
import HeroAskBar from "./assistant/HeroAskBar";

export default function Hero() {
  const t = useTranslations("Hero");
  return (
    <section className="relative min-h-[85vh] w-full overflow-hidden bg-white dark:bg-zinc-950">
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div className="absolute -top-[10%] -end-[10%] h-[600px] w-[600px] rounded-full bg-violet-600/10 blur-[120px]" />
        <div className="absolute top-[40%] -start-[10%] h-[500px] w-[500px] rounded-full bg-blue-600/10 blur-[100px]" />
      </div>

      <div className="container relative z-10 mx-auto grid min-h-[85vh] grid-cols-1 items-center gap-2 px-6 lg:grid-cols-2 lg:gap-12">
        <div className="max-w-2xl pt-8 lg:py-0">
          <div className="mb-8 inline-flex items-center gap-2 rounded-2xl border border-violet-200 bg-violet-50/60 px-4 py-2 text-sm font-bold text-violet-700 backdrop-blur-md dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-300">
            <Sparkles className="h-4 w-4" />
            {t("badge")}
          </div>

          <h1 className="text-5xl font-black leading-[1.05] tracking-tight text-zinc-900 sm:text-7xl lg:text-8xl dark:text-white">
            {t("title1")}
            <span className="block bg-gradient-to-r from-blue-600 to-violet-500 bg-clip-text pb-2 text-transparent">
              {t("title2")}
            </span>
          </h1>

          <p className="mt-4 max-w-lg text-lg font-medium leading-relaxed text-zinc-600 sm:text-xl lg:mt-8 dark:text-zinc-400">
            {t("description")}
          </p>

          <div className="mt-8 lg:mt-10">
            <HeroAskBar />
            <p className="mt-4 text-sm text-zinc-500">
              {t("or")}{" "}
              <Link href="/categories" className="font-semibold text-zinc-900 underline-offset-4 hover:underline dark:text-white">
                {t("browse")}
              </Link>
            </p>
          </div>
        </div>

        <div className="relative lg:block">
          <div className="relative aspect-square w-full">
            <CategoryStack />
          </div>
          <div className="absolute bottom-6 start-0 z-20 hidden w-72 space-y-2 sm:block lg:-start-6">
            <div className="ms-auto w-fit max-w-[85%] rounded-2xl rounded-ee-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-xl">
              {t("chatQ")}
            </div>
            <div className="flex gap-2 rounded-2xl rounded-ss-md border border-zinc-200 bg-white/90 px-4 py-3 text-sm text-zinc-700 shadow-xl backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
              <span>{t("chatA")}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
