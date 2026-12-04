/**
 * Label and icon gate (#641). Three habits the layout audit found across the
 * apps: labels set in tracked capitals, emoji used as icons (they render
 * differently on every Windows build and ignore the theme colour), and an
 * arrow glued to the end of a button's text. Plus XTM's stylesheets, which kept
 * their dark-theme colours as literals instead of tokens.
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

function read(rel: string): string {
  return fs.readFileSync(path.join(repoRoot, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
}

function cssRules(): [string, string, string][] {
  return CSS_TREES.flatMap((d) => walk(d, /\.css$/)).flatMap((file) =>
    [...read(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m): [string, string, string] => [file, m[1].trim(), m[2]]),
  );
}

/** Source lines of non-test TSX, comments stripped, as "file:line text". */
function tsxLines(): string[] {
  return TSX_TREES.flatMap((d) => walk(d, /\.tsx?$/)).flatMap((file) =>
    read(file)
      .replace(/(^|[^:"'`])\/\/.*$/gm, '$1')
      .split('\n')
      .map((line, i) => `${file}:${i + 1} ${line.trim()}`),
  );
}

describe('labels and icons', () => {
  it('sets no label in tracked capitals', () => {
    const tracked = (v: string) => {
      const m = v.trim().match(/^(\.?\d*\.?\d+)(em|px)$/);
      return !!m && (m[2] === 'em' ? Number(m[1]) >= 0.02 : Number(m[1]) >= 0.3);
    };
    const caps = cssRules()
      .filter(([, selector]) => !selector.endsWith('.brand'))
      .filter(([, , body]) => /text-transform\s*:\s*uppercase/.test(body) || tracked(body.match(/letter-spacing\s*:\s*([^;]+)/)?.[1] ?? ''))
      .map(([file, selector]) => `${file}: ${selector}`);
    expect(caps).toEqual([]);
  });

  it('draws no icon with an emoji', () => {
    // Emoji-presentation characters, plus the text-default ones Windows still draws as emoji.
    const emoji = /\p{Emoji_Presentation}|[⚠☀⚙▶☾]/u;
    expect(tsxLines().filter((l) => emoji.test(l.slice(l.indexOf(' '))))).toEqual([]);
  });

  it('glues no arrow to either end of a label', () => {
    const glued = /\w\s+[›»→]\s*(["'`<}]|$)|(["'`>{]|^)\s*[‹«←]\s+\w/;
    expect(tsxLines().filter((l) => glued.test(l.slice(l.indexOf(' '))))).toEqual([]);
  });

  it('keeps XTM colours and mono faces in tokens', () => {
    // App.css and the view stylesheets beside the components, which it imports (#644).
    const literals = ['xtm/frontend/src/App.css', ...walk('xtm/frontend/src/components', /\.css$/)].flatMap((file) =>
      read(file)
        .split('\n')
        .map((line, i) => [i + 1, line.trim()] as const)
        .filter(([, line]) => !line.startsWith('--'))
        .filter(([, line]) => /#[0-9a-fA-F]{3,8}\b|rgba?\(|font-family:[^;]*Consolas/.test(line))
        .map(([n, line]) => `${file}:${n}: ${line}`),
    );
    expect(literals).toEqual([]);
  });
});
