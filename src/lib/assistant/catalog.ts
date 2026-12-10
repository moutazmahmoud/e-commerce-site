import products from "@/data/products.json";
import storeInfo from "@/data/store-info.json";
import type { Product } from "@/types/product";

export type Locale = "en" | "ar";
export type InfoTopic = keyof typeof storeInfo;

export const CATALOG = products as Product[];
export const CATEGORIES = ["apparel", "electronics", "footwear", "accessories"] as const;
export const INFO_TOPICS = Object.keys(storeInfo) as InfoTopic[];

export function getProduct(id: string) {
  return CATALOG.find((p) => p.id === id);
}

export function getStoreInfo(topic: InfoTopic, locale: Locale) {
  return storeInfo[topic]?.[locale] ?? null;
}

/** Arabic and English words mapped to the English tags used in the catalog. */
const SYNONYMS: Record<string, string[]> = {
  جري: ["running"], جرى: ["running"], ركض: ["running"], عداء: ["running"], بيجري: ["running"], runner: ["running"], run: ["running"], jogging: ["running"],
  هدية: ["gift"], هديه: ["gift"], هدايا: ["gift"], present: ["gift"], birthday: ["gift"],
  شتا: ["winter"], شتاء: ["winter"], برد: ["winter", "warm"], دافي: ["warm"], cold: ["winter", "warm"],
  صيف: ["summer"], بحر: ["beach", "summer"], شاطئ: ["beach"],
  سفر: ["travel"], رحلة: ["travel"], trip: ["travel"], flight: ["travel"],
  جيم: ["gym"], رياضة: ["sport", "gym"], تمرين: ["gym", "training"], workout: ["gym", "training"], fitness: ["fitness", "gym"],
  يوجا: ["yoga"], هايكنج: ["hiking"], تخييم: ["camping"],
  شغل: ["work", "office"], مكتب: ["office", "work"], طلاب: ["students"], طالب: ["students"], جامعة: ["students"], dorm: ["students"],
  رسمي: ["formal"], فرح: ["wedding", "formal"], زفاف: ["wedding"], بدلة: ["suit", "formal"],
  سماعة: ["audio"], سماعات: ["audio"], headphones: ["audio"], earbuds: ["audio"], music: ["audio"], موسيقى: ["audio"],
  ساعة: ["watch"], ساعات: ["watch"], لابتوب: ["laptop"], كمبيوتر: ["laptop"], computer: ["laptop"],
  ألعاب: ["gaming"], جيمنج: ["gaming"], gamer: ["gaming"],
  شنطة: ["bag"], شنط: ["bag"], حقيبة: ["bag"], backpack: ["bag"],
  جلد: ["leather"], مجوهرات: ["jewelry"], اكسسوارات: ["accessories"],
  ستات: ["women"], بنات: ["women"], حريمي: ["women"], her: ["women"], wife: ["women", "gift"], girlfriend: ["women", "gift"], mom: ["women", "gift"],
  رجالي: ["men"], مراتي: ["women", "gift"], زوجتي: ["women", "gift"], ماما: ["women", "gift"], امي: ["women", "gift"], اختي: ["women", "gift"], خطيبتي: ["women", "gift"],
  جوزي: ["men", "gift"], زوجي: ["men", "gift"], بابا: ["men", "gift"], ابويا: ["men", "gift"], اخويا: ["men", "gift"], صاحبي: ["men", "gift"], him: ["men"], husband: ["men", "gift"], boyfriend: ["men", "gift"], dad: ["men", "gift"],
  بيت: ["home"], قهوة: ["coffee"], كوتشي: ["footwear"], حذاء: ["footwear"], جزمة: ["footwear"], shoes: ["footwear"], sneakers: ["footwear"],
  ملابس: ["apparel"], هدوم: ["apparel"], clothes: ["apparel"], outfit: ["apparel"],
  إلكترونيات: ["electronics"], الكترونيات: ["electronics"], gadget: ["electronics"], gadgets: ["electronics"],
};

const STOP = new Set(
  "a an the for to of and or with in on my me i want need looking some any show find get best good under over below less than more what which is are do you have can please something gift-ideas عايز عاوز محتاج ممكن في من على عن او أو و ده دي اللي لحد حاجة حاجه اقل أقل تحت فوق اكتر أكثر بس عندكم عندك ايه إيه".split(" "),
);

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export function normalize(text: string) {
  return text
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة\b/g, "ه")
    .trim();
}

function terms(text: string) {
  const words = normalize(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const out = new Set<string>();
  for (const w of words) {
    if (STOP.has(w) || /^\d+$/.test(w)) continue;
    const bare = w.replace(/^(?:وال|بال|لل|ال|و|ب|ل)(?=\p{L}{3})/u, "");
    for (const key of [w, bare, w.replace(/s$/, "")]) {
      const syn = SYNONYMS[key] ?? SYNONYMS[key.replace(/ه$/, "ة")];
      syn?.forEach((s) => out.add(s));
    }
    if (w.length > 2) out.add(w.replace(/s$/, ""));
  }
  return [...out];
}

/** Reads "under 50", "less than $80", "أقل من 100", "تحت ٢٠٠" from free text. */
export function parsePriceLimit(text: string) {
  const t = normalize(text);
  const max = t.match(/(?:under|below|less than|max|up to|cheaper than|اقل من|تحت|لحد|ميزانيه|ميزانية|budget)\s*\$?\s*(\d+)/);
  const min = t.match(/(?:over|above|more than|at least|اكتر من|اكثر من|فوق)\s*\$?\s*(\d+)/);
  return {
    max_price: max ? Number(max[1]) : undefined,
    min_price: min ? Number(min[1]) : undefined,
  };
}

export type SearchArgs = {
  query?: string;
  category?: string;
  max_price?: number;
  min_price?: number;
  limit?: number;
};

const CHEAP = /\b(cheap|budget|affordable|inexpensive)\b|رخيص|ارخص|اقتصادي/;

/**
 * Ranks products against the query. Name matches count most, then tags, then
 * category and description. Weak matches are dropped instead of padding the
 * list, so the model never sees unrelated filler.
 */
/** A product with no keyword match is only kept when it is this close in meaning. */
const SEMANTIC_ONLY = 0.5;

export function rankProducts(
  { query = "", category, max_price, min_price, limit = 6 }: SearchArgs,
  semantic?: Map<string, number> | null,
) {
  const want = terms(query);
  const cat = CATEGORIES.find((c) => c === category?.toLowerCase());
  const scored = CATALOG.filter(
    (p) =>
      (!cat || p.category === cat) &&
      (max_price === undefined || p.price <= max_price) &&
      (min_price === undefined || p.price >= min_price),
  ).map((p) => {
    const tags = (p.tags ?? []).map(normalize);
    const name = normalize(`${p.name_en} ${p.name_ar}`).split(/[^\p{L}\p{N}]+/u);
    const desc = normalize(`${p.description_en} ${p.description_ar}`);
    let score = 0;
    for (const w of want) {
      if (name.some((n) => n === w || n.replace(/s$/, "") === w)) score += 4;
      if (tags.some((t) => t === w || t.split(" ").includes(w))) score += 3;
      else if (w === p.category) score += 2;
      else if (desc.includes(w)) score += 1;
    }
    if (!p.inStock) score -= 1;
    return { p, score };
  });

  const cheapFirst = CHEAP.test(normalize(query));
  const byScore = (a: { p: Product; score: number }, b: { p: Product; score: number }) =>
    b.score - a.score ||
    Number(b.p.inStock) - Number(a.p.inStock) ||
    (cheapFirst ? a.p.price - b.p.price : 0);

  const max = Math.min(Math.max(limit, 1), 8);
  const top = Math.max(0, ...scored.map((s) => s.score));

  // Hybrid ranking: keyword matches stay in, and products that mean the same
  // thing without sharing a word ("quiet for a plane trip" → noise-cancelling
  // headphones) join when they are close in meaning. Scores become 0-1.
  if (semantic && want.length) {
    const floor = Math.max(2, top * 0.4);
    const hybrid = scored
      .map(({ p, score }) => {
        const sim = semantic.get(p.id) ?? 0;
        const keyword = top > 0 ? Math.max(score, 0) / top : 0;
        const keep = score >= floor || sim >= SEMANTIC_ONLY;
        return { p, score: keep ? 0.7 * sim + 0.3 * keyword - (p.inStock ? 0 : 0.1) : -1 };
      })
      .filter((s) => s.score > 0);
    const best = Math.max(0, ...hybrid.map((s) => s.score));
    return hybrid
      .filter((s) => s.score >= best * 0.5)
      .sort((a, b) => b.score - a.score || Number(b.p.inStock) - Number(a.p.inStock) || (cheapFirst ? a.p.price - b.p.price : 0))
      .slice(0, max)
      .map((s) => ({ p: s.p, score: Math.round(s.score * 100) / 100 }));
  }

  // Nothing to match on (e.g. "show me something under $30"): list by filters.
  if (!want.length || top <= 0) {
    return want.length && !cheapFirst
      ? []
      : scored.sort((a, b) => (cheapFirst ? a.p.price - b.p.price : byScore(a, b))).slice(0, max);
  }
  const floor = Math.max(2, top * 0.4);
  return scored.filter((s) => s.score >= floor).sort(byScore).slice(0, max);
}

export function searchProducts(args: SearchArgs) {
  return rankProducts(args).map((s) => s.p);
}

/** Compact product shape that is sent to the language model. */
export function forModel(p: Product, locale: Locale) {
  return {
    id: p.id,
    name: locale === "ar" ? p.name_ar : p.name_en,
    price_usd: p.price,
    category: p.category,
    in_stock: p.inStock,
    tags: p.tags,
    description: locale === "ar" ? p.description_ar : p.description_en,
  };
}

const TOPIC_WORDS: Record<InfoTopic, string[]> = {
  shipping: ["ship", "delivery", "deliver", "arrive", "شحن", "توصيل", "يوصل", "توصل", "وصول"],
  returns: ["return", "refund", "exchange", "استرجاع", "ارجاع", "إرجاع", "ترجيع", "استرداد", "رجع"],
  warranty: ["warranty", "guarantee", "broken", "ضمان", "عطل"],
  payment: ["pay", "payment", "card", "cash", "installment", "دفع", "فيزا", "كاش", "تقسيط", "قسط"],
  sizing: ["size", "fit", "مقاس", "مقاسات"],
  orders: ["track", "tracking", "cancel", "order status", "تتبع", "الغاء", "إلغاء", "طلبي"],
  contact: ["contact", "support", "phone", "email", "تواصل", "خدمه العملاء", "خدمة العملاء", "رقم"],
};

export function detectTopic(text: string): InfoTopic | null {
  const t = normalize(text);
  // English words must match whole words ("fit" is not "outfit"); Arabic
  // words are matched inside longer words because of attached prefixes.
  const hit = (word: string) => {
    const w = normalize(word);
    return /^[a-z ]+$/.test(w)
      ? new RegExp(`\\b${w}(?:s|es|ing|ed|ping|ped)?\\b`).test(t)
      : t.includes(w);
  };
  for (const topic of INFO_TOPICS) {
    if (TOPIC_WORDS[topic].some(hit)) return topic;
  }
  return null;
}
