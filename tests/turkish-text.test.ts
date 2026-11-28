import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { breakFiLigature } from '../src/utils/text';

const ROOT = join(__dirname, '..');
const SCANNED = ['app', 'src/db', 'src/components', 'src/theme'];
const WRAPPER = join('src', 'components', 'ui', 'Text.tsx');
const LEGACY = new Set(
  [
    'ui/collapsible.tsx',
    'animated-icon.tsx',
    'animated-icon.web.tsx',
    'app-tabs.tsx',
    'app-tabs.web.tsx',
    'external-link.tsx',
    'hint-row.tsx',
    'themed-text.tsx',
    'themed-view.tsx',
    'web-badge.tsx',
  ].map((name) => join('src', 'components', name)),
);

function tsxFiles(directory: string): string[] {
  return readdirSync(join(ROOT, directory), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.tsx'))
    .map((name) => join(directory, name));
}

describe('Türkçe yazı', () => {
  it('ekranlar "fi" birleşimini kapatan ortak Text bileşenini kullanır', () => {
    const offenders = SCANNED.flatMap(tsxFiles).filter((file) => {
      const normalized = join(file);
      if (normalized === WRAPPER || LEGACY.has(normalized)) {
        return false;
      }
      const imports = readFileSync(join(ROOT, file), 'utf8').match(
        /import\s*\{[^}]*\}\s*from\s*'react-native';/g,
      );
      return imports?.some((statement) => /\bText\b(?!Input)/.test(statement)) ?? false;
    });
    assert.deepEqual(offenders, []);
  });

  it('"fi" harflerinin tek şekle birleşmesini görünmez ayırıcıyla önler', () => {
    const joiner = String.fromCharCode(0x200c);
    assert.equal(breakFiLigature('Nefis tarifi'), `Nef${joiner}is tarif${joiner}i`);
    assert.equal(breakFiLigature('FİLM, sofra, fındık'), 'FİLM, sofra, fındık');
  });

  it('ortak Text bileşeni bu işlevi kullanır', () => {
    assert.match(readFileSync(join(ROOT, WRAPPER), 'utf8'), /breakFiLigature\(/);
  });
});
