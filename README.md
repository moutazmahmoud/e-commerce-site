# ShopMate: AI Shopping Assistant Store

A bilingual (English / Arabic) e-commerce store with a built-in AI shopping assistant. Shoppers describe what they need in their own words ("a gift for a runner under $150"), and the assistant searches the real catalog, explains its picks and lets them add products to the cart from the chat.

**Live demo:** https://shopmate-ai-store.vercel.app

![ShopMate home page with the assistant open](docs/screenshots/chat-gift.jpg)

## What the assistant does

- **Finds products from the catalog only.** The model calls a `search_products` tool (keywords, category, price range) and may only recommend items that tool returns. Search is hybrid: keyword matches plus semantic similarity, so "something quiet for a long plane trip" finds noise-cancelling headphones. Every recommendation becomes a product card with an Add to cart button.
- **Answers from the store's help center (RAG) and cites it.** Shipping, returns, warranty, payment, size charts, order tracking, product care and buying guides live in 9 bilingual articles. The model calls a `search_help_center` tool, answers only from the sections it returns, and the reply links to its sources on the `/help` page.
- **Knows the page you're on.** "Ask ShopMate about this" on a product page sends the product as context.
- **Speaks English and Arabic**, matching the site language, with full RTL layout.
- **Never breaks the demo.** With no API key, after the daily limit, or if the provider fails, it answers from the best-matching help-center section (retrieval without generation) or a keyword search over the catalog, and tells the shopper it's in quick mode.
- **Guards against abuse:** message length and history limits, per-visitor and daily caps, and a system prompt that keeps it on shopping topics.

| Product page | Arabic (RTL) | Mobile |
| --- | --- | --- |
| ![Product page](docs/screenshots/product-ask.jpg) | ![Arabic home](docs/screenshots/home-ar.jpg) | ![Mobile chat](docs/screenshots/mobile-chat.jpg) |

## How retrieval works (RAG)

1. **Index at build time.** `scripts/rag.mjs` (runs as `prebuild`) splits each English article in `src/data/knowledge/en` into one chunk per section, and embeds every chunk and every product with [all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) via transformers.js. The vectors go to `src/data/rag-index.json` (40 chunks, 42 products, 384 dimensions).
2. **Embed the question at runtime.** The API route runs the same model locally with ONNX Runtime: no embeddings API, no key, no cost, ~10 ms per query once warm.
3. **Hybrid ranking.** Chunks are scored by cosine similarity blended with keyword overlap, so exact terms like "Dubai" or "3-D Secure" still win. Weak matches (below 0.3) are dropped, so off-topic questions return nothing and the model says it doesn't know.
4. **Grounded answer with sources.** The model answers in the shopper's language from the returned sections, and the API returns the source articles, shown as links under the reply.

Products use the same hybrid score: keyword matches always qualify, and products without a shared word qualify only above a similarity of 0.5, so "perfume" still returns nothing and shows up as a demand gap on the owner dashboard.

## Any OpenAI-compatible provider

The assistant talks to the standard `/chat/completions` API with tool calling, so switching providers is one environment variable:

| `AI_PROVIDER` | Default model | Notes |
| --- | --- | --- |
| `groq` (default) | `openai/gpt-oss-120b` | Free tier, no credit card |
| `gemini` | `gemini-flash-latest` | Free tier |
| `openai` | `gpt-4.1-mini` | Paid |

Set `AI_MODEL` or `AI_BASE_URL` to use any other model or compatible endpoint. If a model hits its rate limit or is retired, the assistant moves on to the next model in `AI_FALLBACK_MODELS` (each preset has sensible defaults), so free-tier limits rarely surface to shoppers.

## Tech stack

- **Next.js 16** (App Router, Route Handlers), **React 19**, **TypeScript**
- **transformers.js + ONNX Runtime** for local embeddings (RAG)
- **Tailwind CSS 4**
- **next-intl** for English / Arabic with RTL
- **Zustand** (persisted) for cart, wishlist and chat state
- **React Hook Form + Zod** for checkout and auth forms
- SEO: per-product metadata, JSON-LD (Product, BreadcrumbList), sitemap and robots

## Project structure

```
src/
  app/api/assistant/route.ts   # validation, limits, fallback, product-tag parsing
  lib/assistant/llm.ts         # provider presets, system prompt, tool-calling loop
  lib/assistant/catalog.ts     # bilingual product search (keyword + semantic)
  lib/assistant/rag.ts         # local embeddings, help-center and product retrieval
  lib/assistant/knowledge.ts   # help-center articles and source links
  lib/assistant/offline.ts     # keyword-search answers used without a model
  components/assistant/        # chat panel, hero ask bar, "ask about this" button
  data/products.json           # 42 products in 4 categories (EN/AR)
  data/knowledge/{en,ar}/*.md  # help-center articles (the RAG knowledge base)
  data/rag-index.json          # generated vectors (npm run rag:index)
  data/store-info.json         # short policy texts used by keyword mode
scripts/rag.mjs                # builds the index and downloads the model
```

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: add a free Groq key to AI_API_KEY
npm run dev
```

Open http://localhost:3000. Without a key, the assistant runs in quick mode. After editing an article in `src/data/knowledge`, run `npm run rag:index` (builds also do it).

## Notes

This is a portfolio demo: products, prices and policies are sample data, login is simulated and checkout doesn't take payments.
