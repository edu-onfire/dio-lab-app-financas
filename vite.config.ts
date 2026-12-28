import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// O app roda em https://USUARIO.github.io/REPOSITORIO/ no GitHub Pages.
// Por isso o base nunca é fixo: vem da variável VITE_BASE_PATH
// (o workflow a preenche com o nome do repositório). O padrão local
// assume o repositório "sobra".
const base = process.env.VITE_BASE_PATH ?? '/sobra/';

export default defineConfig({
  base,
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
