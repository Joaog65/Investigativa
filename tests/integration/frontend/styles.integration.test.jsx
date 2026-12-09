/** @jest-environment node */
import { execFileSync } from 'node:child_process';

describe('Integração Vite + Tailwind + CSS legado', () => {
  let css;

  beforeAll(() => {
    // Tailwind registra hooks do loader Node: compilar fora do sandbox do Jest.
    css = execFileSync(process.execPath, ['--input-type=module', '-e', `
      import { build } from 'vite';
      const result = await build({ build: { write: false }, logLevel: 'silent' });
      const css = result.output.find(
        (asset) => asset.type === 'asset' && asset.fileName.endsWith('.css')
      );
      process.stdout.write(css.source);
    `], {
      encoding: 'utf8',
      timeout: 60000,
      env: { ...process.env, NODE_OPTIONS: '' },
    });
  }, 70000);

  test('compila utilitários prefixados com cores e raios da paleta existente', () => {
    expect(css).toContain('.tw\\:bg-primary');
    expect(css).toContain('background-color:var(--accent)');
    expect(css).toContain('.tw\\:rounded-md');
    expect(css).toContain('calc(var(--radius) - 2px)');
    expect(css).not.toContain('@theme');
    expect(css).not.toContain('@import');
  });

  test('preserva regras legadas e não inclui o reset global Preflight', () => {
    expect(css).toContain('@layer legacy');
    expect(css).toContain('--bg-base:#07080b');
    expect(css).toContain('--radius-sm:6px');
    expect(css).toContain('.sidebar{');
    expect(css).toContain('.category-card{');
    expect(css).toContain('[data-slot=button]');
    expect(css).not.toContain('button,input,optgroup,select,textarea');
    expect(css).not.toContain('img,svg,video,canvas,audio,iframe,embed,object');
  });

  test('compartilha tokens de tema com utilitários e mapa sem remover paleta escura', () => {
    expect(css).toContain('--bg-base:#07080b');
    expect(css).toContain('data-theme=light');
    expect(css).toContain('--bg-base:#f5f6f8');
    expect(css).toContain('--map-alliance:');
    expect(css).toContain('background-color:var(--accent)');
  });
});
