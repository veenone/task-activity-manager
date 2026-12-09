/**
 * Roadmap gate (#715). docs/roadmap.md names the next version of every app
 * that ships, and a release has to roll it forward: once a tag stamps an
 * app's wails.json with the version the roadmap was for, this fails until the
 * roadmap heading moves past it.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../../..');
const APP_DIRS = ['tam', 'xtm', 'pie'];
const ROADMAP = 'docs/roadmap.md';

/** Compares two X.Y.Z strings; negative when a is older than b. */
function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

describe('roadmap gate', () => {
  it('compares versions numerically, not as text', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('0.3.0', '0.3.0')).toBe(0);
  });

  it('names a version above the released one for every app that ships', () => {
    const file = path.join(repoRoot, ROADMAP);
    expect(fs.existsSync(file), `${ROADMAP} is missing`).toBe(true);
    const roadmap = fs.readFileSync(file, 'utf8');
    const apps = APP_DIRS.filter((d) => fs.existsSync(path.join(repoRoot, d, 'wails.json')));
    for (const app of apps) {
      const released: string = JSON.parse(
        fs.readFileSync(path.join(repoRoot, app, 'wails.json'), 'utf8'),
      ).info.productVersion;
      const heading = roadmap.match(new RegExp(`^## ${app.toUpperCase()} (\\d+\\.\\d+\\.\\d+)$`, 'm'));
      expect(heading?.[1], `${ROADMAP} has no "## ${app.toUpperCase()} X.Y.Z" heading`).toBeDefined();
      expect(
        compareVersions(heading![1], released),
        `${ROADMAP} still plans ${app.toUpperCase()} ${heading![1]}, but ${released} is released; roll it forward`,
      ).toBeGreaterThan(0);
    }
  });
});
