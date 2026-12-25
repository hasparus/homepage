import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import solidJs from "@astrojs/solid-js";
import { transformerTwoslash } from "@shikijs/twoslash";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import type { ShikiTransformer } from "shiki";

import { rehypePlugins, remarkPlugins } from "./src/build-time";
import { getHiddenPostUrls } from "./src/build-time/hiddenPostUrls";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const commentsEnv = loadEnv(
  process.env.NODE_ENV ?? "development",
  __dirname,
  "COMMENTS_DATABASE_",
);
const commentsConfigured = Boolean(
  commentsEnv.COMMENTS_DATABASE_URL && commentsEnv.COMMENTS_DATABASE_AUTH_TOKEN,
);

// Production URL
const hostname = "haspar.us";
const site = `https://${hostname}/`;

const hiddenPaths = getHiddenPostUrls(resolve(__dirname, "./posts"));

// https://astro.build/config
export default defineConfig({
  site,
  markdown: {
    processor: unified({
      remarkPlugins: remarkPlugins(__dirname),
      rehypePlugins,
    }),
    syntaxHighlight: "shiki",
    shikiConfig: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
      transformers: [
        // Hide twoslash `include` definition blocks from rendered output.
        // The old shiki-twoslash did this automatically; @shikijs/twoslash doesn't.
        // Must run before transformerTwoslash so it can read the raw meta.
        // Uses `root` hook because Astro calls codeToHast (not codeToHtml),
        // so `postprocess` never fires.
        {
          name: "hide-twoslash-include",
          preprocess(_code, options) {
            if (options.meta?.__raw?.match(/\binclude\s+\w+/)) {
              (this as any).__hideBlock = true;
            }
          },
          root(hast) {
            if ((this as any).__hideBlock) {
              // Replace with a hidden span so the HAST stays valid for MDX
              hast.children = [
                {
                  type: "element",
                  tagName: "span",
                  properties: { style: "display:none", "aria-hidden": "true" },
                  children: [],
                },
              ];
            }
          },
        },
        transformerTwoslash({
          explicitTrigger: true,
          twoslashOptions: {
            compilerOptions: {
              strict: true,
              module: 199 /* NodeNext */,
              moduleResolution: 99 /* NodeNext */,
              target: 99 /* ESNext */,
              jsx: 4 /* react-jsx */,
              jsxImportSource: "react",
              types: ["node"],
            },
          },
          // @shikijs/twoslash still resolves its own @shikijs/types, so its
          // ShikiTransformer is structurally identical to but nominally
          // distinct from the one this project's shiki version expects.
        }) as unknown as ShikiTransformer,
      ],
    },
  },
  integrations: [
    mdx(),
    solidJs({ exclude: ["**/*.react.tsx"] }),
    react({ include: ["**/*.react.tsx"] }),
    sitemap({
      filter: (page) => {
        const { pathname } = new URL(page);
        return !hiddenPaths.has(pathname) && !pathname.startsWith("/og/");
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: { include: ["@highlighters/core"] },
    ssr: {
      noExternal: [
        "@fontsource-variable/inter",
        "@fontsource-variable/brygada-1918",
      ],
    },
    define: {
      __COMMENTS_CONFIGURED__: JSON.stringify(commentsConfigured),
      "import.meta.env.PUBLIC_URL": JSON.stringify(makePublicURL()),
    },
  },
});
function makePublicURL() {
  const VERCEL_URL = process.env.VERCEL_URL;
  const DEPLOYMENT_ALIAS = process.env.DEPLOYMENT_ALIAS;

  // If the site is built on CI, the branch is `main`, and we don't have VERCEL_URL,
  // we'll assume GitHub Actions.
  if (process.env.CI && process.env.GITHUB_REF === "refs/heads/main") {
    return site;
  }

  // If the site is built on vercel, we can just use VERCEL_URL.
  if (VERCEL_URL) return VERCEL_URL;
  if (!DEPLOYMENT_ALIAS) {
    // If there's no DEPLOYMENT_ALIAS nor VERCEL_URL, we assume we're building locally.
    return "http://localhost:3000/";
  }

  // Otherwise, we build on GitHub Actions (and get access to Git History).
  // If DEPLOYMENT_ALIAS is set to `main--${hostname}`, we're on the main branch,
  // and we return the canonical URL.
  if (DEPLOYMENT_ALIAS === `main--${hostname}`) return site;

  // Otherwise, we're building a preview deployment, and set the deployment alias
  // in `import.meta.env.PUBLIC_URL`.
  return `https://${DEPLOYMENT_ALIAS}`;
}
