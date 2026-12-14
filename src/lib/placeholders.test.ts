import { describe, expect, it } from 'vitest';
import { extractVariables, resolvePlaceholders, tokenize } from './placeholders';

describe('placeholders', () => {
  it('extracts unique trimmed names in order of first appearance', () => {
    expect(extractVariables('Hi {{ name }}, {{topic}} and {{name}} again {{ tone}}')).toEqual(['name', 'topic', 'tone']);
  });
  it('ignores empty / nested braces', () => {
    expect(extractVariables('{{}} {{ }} {{a{b}} plain {single}')).toEqual([]);
  });
  it('supports Hebrew variable names', () => {
    expect(extractVariables('כתוב על {{נושא}} בסגנון {{style}}')).toEqual(['נושא', 'style']);
  });
  it('resolves all occurrences and keeps empty ones as tokens', () => {
    expect(resolvePlaceholders('{{a}}-{{ a }}-{{b}}', { a: 'X', b: '' })).toBe('X-X-{{b}}');
  });
  it('does not interpret $ replacement patterns', () => {
    expect(resolvePlaceholders('cost {{p}}', { p: "$& $1 $$" })).toBe("cost $& $1 $$");
  });
  it('tokenizes into text and var segments', () => {
    expect(tokenize('a {{x}} b')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'var', name: 'x', raw: '{{x}}' },
      { type: 'text', text: ' b' },
    ]);
  });
});
