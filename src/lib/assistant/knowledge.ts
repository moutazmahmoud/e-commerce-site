import knowledge from "@/data/knowledge.json";
import type { Locale } from "./catalog";

/** Help-center articles (generated from src/data/knowledge by scripts/rag.mjs). */
const DOCS = knowledge.docs;

export type Source = { slug: string; title: string };

export function sourceInfo(slug: string, locale: Locale): Source | null {
  const doc = DOCS.find((d) => d.slug === slug);
  return doc ? { slug, title: doc.title[locale] } : null;
}

/** One "## " section of an article in the shopper's language, by chunk id ("returns-4"). */
export function sectionText(id: string, locale: Locale) {
  const m = id.match(/^(.+)-(\d+)$/);
  const doc = m && DOCS.find((d) => d.slug === m[1]);
  if (!doc) return null;
  const section = doc.body[locale].split(/^## /m).filter((s) => s.trim())[Number(m[2]) - 1];
  if (!section) return null;
  const [heading, ...rest] = section.split("\n");
  // Tables become "Size S: 88-96" style lines for the chat bubble.
  const lines: string[] = [];
  let header: string[] | null = null;
  for (const line of rest.map((l) => l.trim()).filter(Boolean)) {
    if (!line.startsWith("|")) {
      lines.push(line);
      continue;
    }
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.every((c) => /^-+$/.test(c))) continue;
    if (!header) header = cells;
    else lines.push(`- ${cells.map((c, i) => `${header![i]}: ${c}`).join(", ")}`);
  }
  return { heading: heading.trim(), text: lines.join("\n") };
}

export function slugForTopic(topic: string) {
  return DOCS.find((d) => d.topic === topic)?.slug ?? null;
}

export function helpDocs(locale: Locale) {
  return DOCS.map((d) => ({ slug: d.slug, topic: d.topic, title: d.title[locale], body: d.body[locale] }));
}
