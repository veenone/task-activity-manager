/**
 * Polish gate (#642), the last tier of the layout audit. A panel marks itself
 * with a full border or a tint, never a thick stripe down its left edge
 * (blockquotes keep theirs, which is how quoted text is set everywhere); UI
 * text uses a real ellipsis; and headings balance their lines.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../../..');
const CSS_TREES = ['frontend/core/styles', 'frontend/core/src', 'tam/frontend/src', 'xtm/frontend/src', 'pie/frontend/src'];
const TSX_TREES = ['frontend/core/src', 'tam/frontend/src', 'xtm/frontend/src', 'pie/frontend/src'];

function walk(dir: string, ext: RegExp, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(repoRoot, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'wailsjs') walk(rel, ext, acc);
    } else if (ext.test(entry.name) && !entry.name.includes('.test.')) acc.push(rel);
  }
  return acc;
}

const read = (rel: string) => fs.readFileSync(path.join(repoRoot, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');

describe('polish', () => {
  it('marks no panel with a thick left-edge stripe', () => {
    const stripes = CSS_TREES.flatMap((d) => walk(d, /\.css$/)).flatMap((file) =>
      [...read(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter((m) => !/blockquote/.test(m[1]) && /border-left(-width)?\s*:\s*[3-9]px/.test(m[2]))
        .map((m) => `${file}: ${m[1].trim()}`),
    );
    expect(stripes).toEqual([]);
  });

  it('ends UI text with a real ellipsis, not three full stops', () => {
    const dots = TSX_TREES.flatMap((d) => walk(d, /\.tsx?$/)).flatMap((file) =>
      read(file)
        .replace(/(^|[^:"'`])\/\/.*$/gm, '$1')
        .split('\n')
        .map((line, i) => [i + 1, line] as const)
        .filter(([, line]) => /[A-Za-z)]\.\.\.(?=["'`<\s)]|$)/.test(line))
        .map(([n, line]) => `${file}:${n} ${line.trim()}`),
    );
    expect(dots).toEqual([]);
  });

  it('balances heading lines in the stylesheet every app loads', () => {
    const rule = read('frontend/core/styles/primitives.css').match(/(^|\})\s*h1,\s*h2,\s*h3\s*\{([^}]*)\}/)?.[2] ?? '';
    expect(rule).toContain('text-wrap: balance');
  });
});
