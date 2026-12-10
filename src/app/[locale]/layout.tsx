import type { Metadata } from "next";
import { Outfit, Inter } from "next/font/google";
import "./globals.css";
import { NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getMessages, setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ShopAssistant from "@/components/assistant/ShopAssistant";
import Script from "next/script";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin", "latin-ext"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const messages = (await getMessages()) as any;
  const t = messages.HomePage;

  const title = "ShopMate";
  const siteUrl = "https://shopmate-ai-store.vercel.app";
  const description = t.description;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: title,
      template: `%s | ${title}`,
    },
    description: description,
    openGraph: {
      title: title,
      description: description,
      url: `https://shopmate-ai-store.vercel.app/${locale}`,
      siteName: title,
      locale: locale,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: title,
      description: description,
    },
  };
}

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function RootLayout({
  children,
  params,
}: Readonly<Props>) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const dir = locale === "en" ? "ltr" : "rtl";
  return (
    <html lang={locale} dir={dir}>
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" />
        <Script
            id="travelpayouts-script"
            strategy="afterInteractive" // أو lazyOnload لو مش مستعجل عليه
            dangerouslySetInnerHTML={{
              __html: `
                (function () {
                    var script = document.createElement("script");
                    script.async = 1;
                    script.src = 'https://tpembars.com/NTE1MDcw.js?t=515070';
                    document.head.appendChild(script);
                })();
              `,
            }}
          />
      </head>
      <body
        className={`${outfit.variable} ${inter.variable} font-sans antialiased bg-background text-foreground`}
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Header />
          <div className="flex min-h-screen flex-col italic:not-italic font-normal">
            {children}
          </div>
          <Footer />
          <ShopAssistant />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
