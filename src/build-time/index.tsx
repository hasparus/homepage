import type {
  RehypePlugins,
  RemarkPlugin,
  RemarkPlugins,
} from "@astrojs/markdown-remark";
import { resolve } from "node:path";
import remarkSupersub from "remark-supersub";
import type { Pluggable } from "unified";

import { titleCase } from "../lib/titleCase";

import { asidesPlugin } from "./asidesPlugin";
import { derivedTitleAndDatePlugin } from "./derivedTitleAndDatePlugin";
import {
  readingTimePlugin,
  remarkMdxReadingTimePlugin,
} from "./readingTimePlugin";
import { urlOutsideOfPagesDirPlugin } from "./urlOutsideOfPagesDirPlugin";
import { markLinkedImagesPlugin } from "./markLinkedImagesPlugin";
import { unwrapFigcaptionPlugin } from "./unwrapFigcaptionPlugin";
import { xeetPlugin } from "./xeetPlugin";

export const remarkPlugins = (projectDir: string): RemarkPlugins => {
  return checkOptions(
    [
      urlOutsideOfPagesDirPlugin,
      { absoluteDirPath: resolve(projectDir, "./posts") },
    ],
    [derivedTitleAndDatePlugin, { title: titleCase }],
    // Types its transformer on unist `Node`, not mdast `Root`.
    remarkSupersub as unknown as RemarkPlugin,
    readingTimePlugin,
    remarkMdxReadingTimePlugin,
    [
      xeetPlugin,
      {
        snapshotsDir: resolve(projectDir, "./xeets"),
        rendersDir: resolve(projectDir, "./node_modules/.cache/xeet"),
        component: resolve(projectDir, "./src/lib/prose/Xeet.astro"),
      },
    ],
  );
};

export const rehypePlugins: RehypePlugins = checkOptions(
  [asidesPlugin, {}],
  unwrapFigcaptionPlugin,
  markLinkedImagesPlugin,
);

/**
 * Adds autocomplete and typechecking to plugin tuples.
 */
function checkOptions<TPlugins extends Pluggable[]>(
  ...p: {
    [I in keyof TPlugins]: TPlugins[I] extends [
      infer TPlugin extends (...args: never[]) => unknown,
      unknown,
    ]
      ? [TPlugin, ...Parameters<TPlugin>]
      : TPlugins[I];
  }
) {
  return p;
}
