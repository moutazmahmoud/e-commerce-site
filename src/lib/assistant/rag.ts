import path from "node:path";
import index from "@/data/rag-index.json";
import { normalize } from "./catalog";

/**
 * Retrieval for the assistant. The help-center articles and the catalog were
 * embedded at build time (scripts/rag.mjs); here we embed the question with the
 * same local model and rank by cosine similarity, blended with keyword overlap
 * so exact terms ("Dubai", "3-D Secure") still win.
 */

type Chunk = { id: string; slug: string; topic: string; heading: string; text: string; v: number[] };
type Extractor = (text: string, opts: { pooling: "mean"; normalize: boolean }) => Promise<{ data: Float32Array }>;

const CHUNKS = index.chunks as Chunk[];
const PRODUCT_VECTORS = index.products as Record<string, number[]>;

let extractor: Promise<Extractor> | null = null;

function loadExtractor() {
  extractor ??= (async () => {
    const { env, pipeline } = await import("@huggingface/transformers");
    // The model ships with the deployment (downloaded by the prebuild step);
    // /tmp is only used if it has to be fetched again.
    env.localModelPath = path.join(process.cwd(), "models");
    env.cacheDir = process.env.VERCEL ? "/tmp/hf" : path.join(process.cwd(), "models");
    return (await pipeline("feature-extraction", index.model, { dtype: "q8" })) as unknown as Extractor;
  })().catch((err) => {
    extractor = null;
    throw err;
  });
  return extractor;
}

const cache = new Map<string, number[]>();

/** Embeds a short text. Returns null if the model can't load, so callers fall back to keywords. */
export async function embed(text: string) {
  const key = text.trim().toLowerCase().slice(0, 300);
  const hit = cache.get(key);
  if (hit) return hit;
  try {
    const run = await loadExtractor();
    const out = await run(key, { pooling: "mean", normalize: true });
    const vector = Array.from(out.data);
    if (cache.size > 500) cache.clear();
    cache.set(key, vector);
    return vector;
  } catch (err) {
    console.warn("[rag] embeddings unavailable, using keywords only:", err instanceof Error ? err.message : err);
    return null;
  }
}

function cosine(a: number[], b: number[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

const STOP = new Set("a an the and or of to for in on at is are do does can i my me you your we our it this that what how when where which with from be have has will".split(" "));

function words(text: string) {
  return normalize(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(?:ing|es|s)$/, ""));
}

/** Share of the question's words that appear in the chunk. */
function overlap(query: string[], text: string) {
  if (!query.length) return 0;
  const have = new Set(words(text));
  return query.filter((w) => have.has(w)).length / query.length;
}

const MIN_SCORE = 0.3;

export type HelpResult = { id: string; source: string; section: string; text: string; score: number; topic: string };

/** Top help-center sections for an (English) question, best first. Empty if nothing is relevant. */
export async function searchHelpCenter(query: string, k = 3): Promise<HelpResult[]> {
  const vector = await embed(query);
  const q = words(query);
  const scored = CHUNKS.map((c) => {
    const lexical = overlap(q, `${c.heading} ${c.text}`);
    const semantic = vector ? cosine(vector, c.v) : 0;
    const score = vector ? 0.8 * semantic + 0.2 * lexical : lexical * 0.6;
    return { c, score };
  }).sort((a, b) => b.score - a.score);

  const top = scored[0]?.score ?? 0;
  if (top < MIN_SCORE) return [];
  return scored
    .filter((s) => s.score >= Math.max(MIN_SCORE, top * 0.7))
    .slice(0, k)
    .map(({ c, score }) => ({
      id: c.id,
      source: c.slug,
      section: c.heading,
      text: c.text,
      score: Math.round(score * 100) / 100,
      topic: c.topic,
    }));
}

/** Cosine similarity of every product to the question, or null without the model. */
export async function productSimilarity(query: string) {
  const vector = await embed(query);
  if (!vector) return null;
  return new Map(Object.entries(PRODUCT_VECTORS).map(([id, v]) => [id, cosine(vector, v)]));
}
