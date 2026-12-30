import { defineConfig, exports } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'field-agents',
    compatibilityDate: '2026-12-01',
    entrypoint: 'src/server/index.ts',
    assets: { runWorkerFirst: ['/new', '/a/*', '/play/*'] },
    exports: { Game: exports.durableObject({ storage: 'sqlite' }) },
  },
});
