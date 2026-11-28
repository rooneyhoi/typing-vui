import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Hard rules from CLAUDE.md that can be enforced mechanically:
//  3  no network APIs, 8 no innerHTML, 2 no dynamic import(), 10 engine purity.
const networkGlobals = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({
  name,
  message: 'CLAUDE.md rule 3: no network requests.',
}));

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'test-results/**', 'docs/**', 'assets-src/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...networkGlobals],
      'no-restricted-properties': [
        'error',
        { object: 'navigator', property: 'sendBeacon', message: 'CLAUDE.md rule 3.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]',
          message: 'CLAUDE.md rule 8: use textContent, never innerHTML.',
        },
        {
          selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
          message: 'CLAUDE.md rule 8: use textContent, never innerHTML.',
        },
        { selector: 'ImportExpression', message: 'CLAUDE.md rule 2: no dynamic import().' },
      ],
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': 'allow-with-description' }],
    },
  },
  {
    // Engine is pure logic: no DOM, no storage, no wall clock, no Math.random (CLAUDE.md rule 10).
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...networkGlobals,
        ...['window', 'document', 'localStorage', 'sessionStorage', 'navigator'].map((name) => ({
          name,
          message: 'CLAUDE.md rule 10: engine must not touch the DOM or storage.',
        })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'CLAUDE.md rule 10: inject an Rng.' },
        { object: 'Date', property: 'now', message: 'CLAUDE.md rule 10: inject a Clock.' },
        { object: 'performance', property: 'now', message: 'CLAUDE.md rule 10: inject a Clock.' },
      ],
    },
  },
);
