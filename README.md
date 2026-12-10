# ShopMate: AI Shopping Assistant Store

A bilingual (English / Arabic) e-commerce store with a built-in AI shopping assistant. Shoppers describe what they need in their own words ("a gift for a runner under $150"), and the assistant searches the real catalog, explains its picks and lets them add products to the cart from the chat.

**Live demo:** https://shopmate-ai-store.vercel.app

![ShopMate home page with the assistant open](docs/screenshots/chat-gift.jpg)

## What the assistant does

- **Finds products from the catalog only.** The model calls a `search_products` tool (keywords, category, price range) and may only recommend items that tool returns. Every recommendation becomes a product card with an Add to cart button.
- **Answers store questions from the store's own policies.** Shipping, returns, warranty, payment, sizing and order questions go through a `get_store_info` tool, so answers quote the policy instead of guessing.
- **Knows the page you're on.** "Ask ShopMate about this" on a product page sends the product as context.
- **Speaks English and Arabic**, matching the site language, with full RTL layout.
- **Never breaks the demo.** With no API key, after the daily limit, or if the provider fails, it falls back to a keyword search over the same catalog and policies, and tells the shopper it's in quick-search mode.
- **Guards against abuse:** message length and history limits, per-visitor and daily caps, and a system prompt that keeps it on shopping topics.

| Product page | Arabic (RTL) | Mobile |
| --- | --- | --- |
| ![Product page](docs/screenshots/product-ask.jpg) | ![Arabic home](docs/screenshots/home-ar.jpg) | ![Mobile chat](docs/screenshots/mobile-chat.jpg) |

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
  lib/assistant/catalog.ts     # bilingual product search and policy lookup
  lib/assistant/offline.ts     # keyword-search answers used without a model
  components/assistant/        # chat panel, hero ask bar, "ask about this" button
  data/products.json           # 42 products in 4 categories (EN/AR)
  data/store-info.json         # store policies (EN/AR)
```

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: add a free Groq key to AI_API_KEY
npm run dev
```

Open http://localhost:3000. Without a key, the assistant runs in keyword-search mode.

## Notes

This is a portfolio demo: products, prices and policies are sample data, login is simulated and checkout doesn't take payments.
