// Prints what the catalog search returns for typical assistant queries.
// Run: npx tsx scripts/search-check.ts
import { searchProducts, type SearchArgs } from "../src/lib/assistant/catalog";

const queries: SearchArgs[] = [
  { query: "gift for wife", max_price: 100 },
  { query: "gift women", max_price: 100 },
  { query: "women gift", category: "accessories", max_price: 100 },
  { query: "running gift", max_price: 150 },
  { query: "running shoes", max_price: 150 },
  { query: "headphones for long flights" },
  { query: "noise cancelling headphones travel" },
  { query: "something for my dad who likes coffee" },
  { query: "birthday present for a teenager" },
  { query: "outfit for a wedding" },
  { query: "cheap gift under 20" },
];

for (const q of queries) {
  const names = searchProducts(q).map((p) => `${p.name_en} $${p.price}`);
  console.log(JSON.stringify(q), "\n   ->", names.join(" | "));
}
