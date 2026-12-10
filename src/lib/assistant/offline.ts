import {
  CATEGORIES,
  detectTopic,
  getStoreInfo,
  normalize,
  parsePriceLimit,
  searchProducts,
  type Locale,
} from "./catalog";

const CATEGORY_WORDS: Record<string, string[]> = {
  apparel: ["apparel", "clothes", "clothing", "shirt", "jacket", "ملابس", "هدوم", "قميص", "جاكيت"],
  electronics: ["electronics", "gadget", "الكترونيات"],
  footwear: ["shoe", "sneaker", "boot", "footwear", "كوتشي", "حذاء", "احذيه", "جزمه"],
  accessories: ["accessor", "اكسسوار"],
};

const GREETING = /^(hi|hello|hey|salam|مرحبا|اهلا|هاي|السلام عليكم|ازيك)\b/;

/**
 * Answers without a language model: keyword search over the catalog plus the
 * store's policy texts. Used when no API key is set or the free quota runs out,
 * so the demo always works.
 */
export function offlineAnswer(question: string, locale: Locale) {
  const ar = locale === "ar";
  const q = normalize(question);

  if (GREETING.test(q) && q.split(/\s+/).length <= 3) {
    return {
      reply: ar
        ? "أهلًا! قل لي ماذا تبحث عنه، مثل: هدية لشخص يحب الجري بأقل من 150 دولارًا، أو اسأل عن الشحن والإرجاع."
        : "Hi! Tell me what you're shopping for, for example a gift for a runner under $150, or ask about shipping and returns.",
      productIds: [],
      kind: "chat" as const,
    };
  }

  const topic = detectTopic(question);
  if (topic) {
    return { reply: getStoreInfo(topic, locale) ?? "", productIds: [], kind: "policy" as const, topic };
  }

  const category = Object.entries(CATEGORY_WORDS).find(([, words]) =>
    words.some((w) => q.includes(w)),
  )?.[0] as (typeof CATEGORIES)[number] | undefined;
  const results = searchProducts({ query: question, category, ...parsePriceLimit(question), limit: 4 });

  if (!results.length) {
    return {
      reply: ar
        ? "لم أجد منتجات بهذه المواصفات. جرّب ميزانية أعلى أو صف ما تحتاجه بطريقة أخرى."
        : "I couldn't find products that match. Try a higher budget or describe what you need differently.",
      productIds: [],
      kind: "gap" as const,
    };
  }
  const lines = results.map((p) =>
    ar ? `- ${p.name_ar}: ${p.price.toFixed(2)} دولار` : `- ${p.name_en}: $${p.price.toFixed(2)}`,
  );
  return {
    reply: (ar ? "هذه أقرب المنتجات لطلبك:\n" : "Here are the closest matches:\n") + lines.join("\n"),
    productIds: results.map((p) => p.id),
    kind: "products" as const,
  };
}
