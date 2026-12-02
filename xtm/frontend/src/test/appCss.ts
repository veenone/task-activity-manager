/// <reference types="node" />
// App.css as the app loads it, for tests that read rules as text: each
// `@import "./x.css"` line is replaced by that file, so a rule moved beside
// its component (#644) is still found, in the order the cascade sees it.
// Read through fs, not a ?raw import: with css off in the test config, ?raw
// hands back "".
import fs from "node:fs";
import path from "node:path";

const src = path.resolve(__dirname, "..");
const IMPORT = /^@import\s+"(\.\/[^"]+)";\s*$/gm;

/** The relative paths App.css imports, in order. */
export const appImports = (): string[] =>
  [...fs.readFileSync(path.join(src, "App.css"), "utf8").matchAll(IMPORT)].map((m) => m[1]);

/** The text of a stylesheet under src, comments stripped, with its imports inlined. */
export function readCss(rel = "App.css"): string {
  const file = path.join(src, rel);
  const text = fs.readFileSync(file, "utf8").replace(IMPORT, (_line, dep: string) =>
    readCss(path.relative(src, path.join(path.dirname(file), dep))),
  );
  return text.replace(/\/\*[\s\S]*?\*\//g, " ");
}
