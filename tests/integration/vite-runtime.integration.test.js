import { execFileSync } from 'node:child_process';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL_TEST;
const describeIntegration = TEST_DATABASE_URL ? describe : describe.skip;

describeIntegration('Vite 6 integrado à SPA e à API Express', () => {
  test('dev transforma JSX/HMR, proxy mantém contratos e preview serve rotas profundas', () => {
    // O processo real evita misturar o loader do bundler com o sandbox Jest.
    const report = JSON.parse(execFileSync(process.execPath, ['tests/support/check-vite-runtime.mjs'], {
      encoding: 'utf8',
      timeout: 90000,
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL, NODE_OPTIONS: '', NODE_ENV: 'test' },
    }));
    expect(report).toEqual({
      developmentSpa: true,
      jsxAndHmr: true,
      apiProxy: true,
      previewSpa: true,
    });
  }, 100000);
});
