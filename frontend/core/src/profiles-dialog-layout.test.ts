/**
 * Manage Profiles layout (#755). The profile list was 240px, so a profile's
 * key, Active badge and Copy overflowed its row and the badge was cut off at
 * the list's edge. jsdom applies no stylesheet, so these read the rules in
 * primitives.css: the list is wide enough for the row, and the row's meta line
 * wraps rather than overflowing.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const css = fs.readFileSync(path.resolve(__dirname, '../styles/primitives.css'), 'utf8');

// The declarations of the first rule whose selector is exactly `selector`.
function declarations(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm'));
  if (!m) throw new Error(`no rule for ${selector}`);
  return m[1];
}

const px = (block: string, prop: string): number | undefined => {
  const m = block.match(new RegExp(`${prop}:\\s*(\\d+)px`));
  return m ? Number(m[1]) : undefined;
};

describe('Manage Profiles layout', () => {
  it('the profile list is wide enough for a profile row with its key, badge and Copy', () => {
    expect(px(declarations('.profiles-list'), 'width')).toBeGreaterThanOrEqual(300);
  });

  it('the list keeps that width in a flex row, so it does not shrink to its content', () => {
    expect(declarations('.profiles-list')).toMatch(/flex:\s*0\s+0\s+(\d+)px/);
  });

  it('the row meta line wraps, so the badge and Copy move down instead of overflowing', () => {
    expect(declarations('.profiles-row-meta')).toMatch(/flex-wrap:\s*wrap/);
  });

  it('a long profile key can break across lines', () => {
    expect(declarations('.profiles-row-key')).toMatch(/overflow-wrap:\s*anywhere/);
  });
});
