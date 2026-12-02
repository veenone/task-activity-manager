/**
 * Interaction-state gate (#640). Every stylesheet the three apps load is read
 * for four defects a layout audit found: a primary fill whose text is under
 * 4.5:1 in either theme, a disabled state shown by opacity alone, a width
 * animation, and a dialog sized against `100vw`, which counts the scrollbar.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../../..');
const TREES = ['frontend/core/styles', 'frontend/core/src', 'tam/frontend/src', 'xtm/frontend/src', 'pie/frontend/src'];

function cssFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(repoRoot, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) cssFiles(rel, acc);
    else if (entry.name.endsWith('.css')) acc.push(rel);
  }
  return acc;
}

/** Each rule as [file, selector, body], comments stripped; nested at-rule bodies are read as rules too. */
function rules(): [string, string, string][] {
  const out: [string, string, string][] = [];
  for (const file of TREES.flatMap((d) => cssFiles(d))) {
    const css = fs.readFileSync(path.join(repoRoot, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push([file, m[1].trim(), m[2]]);
  }
  return out;
}

function block(css: string, selector: string): Map<string, string> {
  const open = css.indexOf('{', css.indexOf(`${selector} {`));
  const body = css.slice(open + 1, css.indexOf('}', open)).replace(/\/\*[\s\S]*?\*\//g, '');
  return new Map([...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Resolves a token to a #rrggbb value, following var() inside the theme and then the light block. */
function hex(name: string, theme: Map<string, string>, light: Map<string, string>): string {
  const raw = theme.get(name) ?? light.get(name) ?? '';
  const ref = raw.match(/^var\((--[\w-]+)\)$/);
  if (ref) return hex(ref[1], theme, light);
  return raw.length === 4 ? `#${[...raw.slice(1)].map((c) => c + c).join('')}` : raw;
}

describe('interaction states', () => {
  const tokens = fs.readFileSync(path.join(repoRoot, 'frontend/core/styles/tokens.css'), 'utf8');
  const light = block(tokens, ':root');
  const dark = block(tokens, ':root[data-theme="dark"]');

  it('keeps text on an accent fill at 4.5:1 or more in both themes, at rest and on hover', () => {
    const ratios = Object.fromEntries(
      (['light', 'dark'] as const).flatMap((name) => {
        const theme = name === 'light' ? light : dark;
        const ink = hex('--on-accent', theme, light);
        return ['--accent-fill', '--accent-fill-hover'].map((fill) => [`${name} ${fill}`, contrast(ink, hex(fill, theme, light)) >= 4.5]);
      }),
    );
    expect(ratios).toEqual({
      'light --accent-fill': true,
      'light --accent-fill-hover': true,
      'dark --accent-fill': true,
      'dark --accent-fill-hover': true,
    });
  });

  it('fills a control that carries --on-accent text with --accent-fill, never the raw accent', () => {
    const raw = rules()
      .filter(([, , body]) => /background(-color)?:\s*var\(--accent(-hover)?\)/.test(body) && /color:\s*var\(--on-accent\)/.test(body))
      .map(([file, selector]) => `${file}: ${selector}`);
    expect(raw).toEqual([]);
  });

  it('shows a disabled control by its colours and cursor, not by opacity', () => {
    const faded = rules()
      .filter(([, selector, body]) => /:disabled|aria-disabled/.test(selector) && !/:not\(:disabled\)|:not\(\[aria-disabled/.test(selector) && /(^|[;\s])opacity\s*:/.test(body))
      .map(([file, selector]) => `${file}: ${selector}`);
    expect(faded).toEqual([]);
  });

  it('never animates width', () => {
    const widths = rules()
      .filter(([, , body]) => /transition[^;]*\bwidth\b/.test(body))
      .map(([file, selector]) => `${file}: ${selector}`);
    expect(widths).toEqual([]);
  });

  // A max-width only caps, so it cannot push the page wider; a width can.
  it('sets no width against 100vw, which includes the scrollbar', () => {
    const vw = rules()
      .filter(([, , body]) => /(^|[;\s])width\s*:[^;]*100vw/.test(body))
      .map(([file, selector]) => `${file}: ${selector}`);
    expect(vw).toEqual([]);
  });
});
