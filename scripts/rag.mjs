/**
 * Builds the assistant's retrieval index.
 *
 * 1. Reads the help-center articles in src/data/knowledge/{en,ar}/*.md and
 *    writes src/data/knowledge.json for the /help page.
 * 2. Splits the English articles into one chunk per "## " section and embeds
 *    every chunk and every product with a small local model
 *    (all-MiniLM-L6-v2, 384 dimensions, ~23 MB, no API key or cost).
 * 3. Writes the vectors to src/data/rag-index.json.
 *
 * The model is downloaded once into ./models, which the API route loads at
 * runtime to embed the shopper's question with the same model.
 *
 * Runs before every build (npm "prebuild"), or by hand with `npm run rag:index`.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { env, pipeline } from "@huggingface/transformers";

export const MODEL = "Xenova/all-MiniLM-L6-v2";
const ROOT = process.cwd();
const KB = join(ROOT, "src/data/knowledge");

env.cacheDir = join(ROOT, "models");
env.localModelPath = join(ROOT, "models");

function parse(file) {
  const raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`Missing front matter in ${file}`);
  const meta = Object.fromEntries(
    m[1].split("\n").map((line) => {
      const i = line.indexOf(":");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
  );
  return { ...meta, body: m[2].trim() };
}

function sections(body) {
  return body
    .split(/^## /m)
    .filter((s) => s.trim())
    .map((s) => {
      const [heading, ...rest] = s.split("\n");
      return { heading: heading.trim(), text: rest.join("\n").trim() };
    });
}

/** Tables read better to the model as "Size S: 88-96" lines. */
function plain(text) {
  const lines = text.split("\n");
  const out = [];
  let header = null;
  for (const line of lines) {
    if (!line.startsWith("|")) {
      header = null;
      out.push(line);
      continue;
    }
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.every((c) => /^-+$/.test(c))) continue;
    if (!header) header = cells;
    else out.push(cells.map((c, i) => `${header[i]} ${c}`).join(", "));
  }
  return out.join("\n").trim();
}

const round = (v) => Array.from(v, (x) => Math.round(x * 1e4) / 1e4);

async function main() {
  // Reading order on the /help page; new articles go to the end.
  const ORDER = ["shipping", "returns", "orders", "payment", "size-guide", "product-care", "warranty", "buying-guides", "contact"];
  const rank = (slug) => (ORDER.includes(slug) ? ORDER.indexOf(slug) : ORDER.length);
  const slugs = readdirSync(join(KB, "en"))
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.slice(0, -3))
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

  const docs = slugs.map((slug) => {
    const en = parse(join(KB, "en", `${slug}.md`));
    const ar = parse(join(KB, "ar", `${slug}.md`));
    if (en.topic !== ar.topic) throw new Error(`Topic mismatch in ${slug}`);
    return { slug, topic: en.topic, title: { en: en.title, ar: ar.title }, body: { en: en.body, ar: ar.body } };
  });
  writeFileSync(join(ROOT, "src/data/knowledge.json"), JSON.stringify({ docs }, null, 1) + "\n");

  const chunks = docs.flatMap((doc) =>
    sections(doc.body.en).map((s, i) => ({
      id: `${doc.slug}-${i + 1}`,
      slug: doc.slug,
      topic: doc.topic,
      heading: s.heading,
      text: plain(s.text),
    })),
  );

  const products = JSON.parse(readFileSync(join(ROOT, "src/data/products.json"), "utf8"));

  const embed = await pipeline("feature-extraction", MODEL, { dtype: "q8" });
  const vectors = async (texts) => (await embed(texts, { pooling: "mean", normalize: true })).tolist();

  const docTitle = Object.fromEntries(docs.map((d) => [d.slug, d.title.en]));
  const chunkVecs = await vectors(chunks.map((c) => `${docTitle[c.slug]}. ${c.heading}. ${c.text}`));
  const productVecs = await vectors(
    products.map((p) => `${p.name_en}. ${p.category}. ${p.tags.join(", ")}. ${p.description_en}`),
  );

  const index = {
    model: MODEL,
    dims: chunkVecs[0].length,
    chunks: chunks.map((c, i) => ({ ...c, v: round(chunkVecs[i]) })),
    products: Object.fromEntries(products.map((p, i) => [p.id, round(productVecs[i])])),
  };
  writeFileSync(join(ROOT, "src/data/rag-index.json"), JSON.stringify(index) + "\n");
  console.log(`rag: ${docs.length} articles, ${chunks.length} chunks, ${products.length} products indexed`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
