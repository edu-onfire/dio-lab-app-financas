import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// O app roda em https://USUARIO.github.io/REPOSITORIO/ no GitHub Pages.
// Por isso o base nunca é fixo: vem da variável VITE_BASE_PATH
// (o workflow a preenche com o nome do repositório). O padrão local
// assume o repositório "sobra".
const base = process.env.VITE_BASE_PATH ?? '/sobra/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      // Nova versão só troca quando a pessoa toca em "Atualizar agora":
      // a página nunca é recarregada no meio do uso.
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'sobra',
        short_name: 'sobra',
        description:
          'Organize suas finanças conversando em linguagem natural. Seus dados ficam apenas no seu navegador.',
        lang: 'pt-BR',
        theme_color: '#17613a',
        background_color: '#f7f7f5',
        display: 'standalone',
        // Relativos: resolvem para o subcaminho do GitHub Pages (/REPOSITORIO/).
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webmanifest}'],
        // Navegação por hash: a casca do app é sempre o index.html compilado.
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
