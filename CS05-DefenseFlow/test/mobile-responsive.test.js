import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(
    new URL('../public/index.html', import.meta.url),
    'utf8'
);

const css = readFileSync(
    new URL('../public/style.css', import.meta.url),
    'utf8'
);

test('Mobile viewport configuration exists', () => {
    assert.match(
        html,
        /<meta[^>]*name=["']viewport["'][^>]*>/i
    );
});

test('Viewport adapts to device width', () => {
    assert.match(html, /width=device-width/i);
});

test('CSS contains responsive media queries', () => {
    assert.match(css, /@media\s*[^{]+\{/i);
});