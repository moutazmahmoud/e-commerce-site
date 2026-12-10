import { getProduct } from "@/lib/assistant/catalog";
import type { Conversation } from "./metrics";

/**
 * Sample traffic for the owner dashboard. The demo has no database, so these
 * conversations are generated from a fixed seed: the numbers stay stable for a
 * given day and look like a small store a few weeks after launch.
 */

type Seed = {
  en: string;
  ar: string;
  kind: Conversation["kind"];
  topic?: string;
  need?: string;
  products?: string[];
  weight: number;
};

const BANK: Seed[] = [
  // Product requests
  { en: "A gift for my wife under $100", ar: "هدية لمراتي أقل من 100 دولار", kind: "products", products: ["p39", "p23", "p12"], weight: 9 },
  { en: "Headphones for long flights", ar: "سماعات للسفر الطويل", kind: "products", products: ["p3", "p38"], weight: 8 },
  { en: "Shoes for trail running", ar: "كوتشي جري للجبل", kind: "products", products: ["p28", "p8"], weight: 7 },
  { en: "Something warm for winter", ar: "حاجة دفا للشتا", kind: "products", products: ["p11", "p27", "p2"], weight: 7 },
  { en: "What should I wear to a wedding?", ar: "ألبس إيه في فرح؟", kind: "products", products: ["p40", "p34"], weight: 5 },
  { en: "Gift for my dad, he loves coffee", ar: "هدية لبابا بيحب القهوة", kind: "products", products: ["p13", "p17"], weight: 5 },
  { en: "Cheap gift under $20", ar: "هدية رخيصة أقل من 20 دولار", kind: "products", products: ["p13", "p17", "p31"], weight: 6 },
  { en: "Gym essentials", ar: "حاجات للجيم", kind: "products", products: ["p36", "p37", "p4"], weight: 5 },
  { en: "A bag for my laptop", ar: "شنطة للابتوب", kind: "products", products: ["p15", "p42"], weight: 4 },
  { en: "Gaming setup for my son", ar: "حاجات جيمنج لابني", kind: "products", products: ["p10", "p18"], weight: 4 },
  { en: "Smartwatch to track workouts", ar: "ساعة ذكية للتمارين", kind: "products", products: ["p4", "p25"], weight: 5 },
  { en: "Bag for the beach", ar: "شنطة للبحر", kind: "products", products: ["p32", "p19"], weight: 3 },
  { en: "Earbuds for running", ar: "سماعات للجري", kind: "products", products: ["p29", "p38"], weight: 4 },
  { en: "A red handbag as a gift", ar: "شنطة يد هدية", kind: "products", products: ["p30", "p32"], weight: 3 },
  { en: "Camera for a trip", ar: "كاميرا للرحلة", kind: "products", products: ["p7"], weight: 2 },
  // Store policies
  { en: "How long does shipping take?", ar: "الشحن بياخد قد إيه؟", kind: "policy", topic: "shipping", weight: 7 },
  { en: "Can I return shoes if they don't fit?", ar: "ينفع أرجع الكوتشي لو مقاسه مش مظبوط؟", kind: "policy", topic: "returns", weight: 6 },
  { en: "Is there a warranty on headphones?", ar: "في ضمان على السماعات؟", kind: "policy", topic: "warranty", weight: 3 },
  { en: "Do you accept cash on delivery?", ar: "في دفع عند الاستلام؟", kind: "policy", topic: "payment", weight: 4 },
  { en: "What size should I order?", ar: "أطلب مقاس إيه؟", kind: "policy", topic: "sizing", weight: 3 },
  { en: "Where is my order?", ar: "الأوردر بتاعي فين؟", kind: "policy", topic: "orders", weight: 2 },
  // Requests the store can't serve: these become demand gaps
  { en: "Do you sell perfume?", ar: "عندكم برفانات؟", kind: "gap", need: "perfume", weight: 5 },
  { en: "A dress for an evening party", ar: "فستان سهرة", kind: "gap", need: "evening dress", weight: 4 },
  { en: "Kids' sneakers size 30", ar: "كوتشي أطفال مقاس 30", kind: "gap", need: "kids shoes", weight: 3 },
  { en: "Case for iPhone 15", ar: "جراب آيفون 15", kind: "gap", need: "phone case", weight: 3 },
  { en: "Swimsuit for summer", ar: "مايوه للصيف", kind: "gap", need: "swimwear", weight: 2 },
  { en: "Tablet for drawing", ar: "تابلت للرسم", kind: "gap", need: "drawing tablet", weight: 1 },
  // Small talk
  { en: "Hi", ar: "أهلاً", kind: "chat", weight: 3 },
];

const TOTAL_WEIGHT = BANK.reduce((sum, s) => sum + s.weight, 0);
const DAY = 86_400_000;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rand: () => number) {
  let r = rand() * TOTAL_WEIGHT;
  for (const s of BANK) {
    r -= s.weight;
    if (r <= 0) return s;
  }
  return BANK[0];
}

/** `days` days of sample conversations ending at `now`, newest last. */
export function demoConversations(now: number, days = 60): Conversation[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const out: Conversation[] = [];

  for (let d = days - 1; d >= 0; d--) {
    const start = today.getTime() - d * DAY;
    const rand = rng(Math.floor(start / DAY));
    const weekday = new Date(start).getDay();
    // Slow growth since launch, busier Thursday to Saturday, some noise.
    const growth = 13 + (days - d) * 0.14;
    const weekend = weekday === 4 || weekday === 5 || weekday === 6 ? 1.35 : 1;
    let count = Math.round(growth * weekend * (0.8 + rand() * 0.4));
    // Today is only partly over.
    if (d === 0) count = Math.round((count * Math.max(0, now - start)) / DAY);

    for (let i = 0; i < count; i++) {
      const seed = pick(rand);
      const at = start + Math.floor(rand() * (d === 0 ? Math.max(1, now - start) : DAY));
      const ar = rand() < 0.35;
      const productIds = seed.products ?? [];
      const addedIds: string[] = [];
      let revenue = 0;
      if (productIds.length && rand() < 0.34) {
        const id = productIds[Math.floor(rand() * productIds.length)];
        addedIds.push(id);
        if (rand() < 0.42) revenue = getProduct(id)?.price ?? 0;
      }
      out.push({
        id: `demo-${d}-${i}`,
        at,
        question: ar ? seed.ar : seed.en,
        locale: ar ? "ar" : "en",
        mode: rand() < 0.93 ? "ai" : "offline",
        kind: seed.kind,
        topic: seed.topic,
        need: seed.need,
        productIds,
        addedIds,
        revenue,
        live: false,
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
