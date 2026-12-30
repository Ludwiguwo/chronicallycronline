import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//,
              priority: 3,
            },
            { name: 'controls', test: /node_modules\/(@radix-ui|radix-ui|@floating-ui|vaul)\//, priority: 2 },
            { name: 'schemas', test: /node_modules\/zod\// },
            // These large tables rarely change together. Keep their HTTP
            // and offline cache keys independent of planner UI edits.
            { name: 'gear-items', test: /\/src\/features\/gear\/catalog\/items\.json$/ },
            { name: 'gear-attributes', test: /\/src\/features\/gear\/catalog\/profiles\.json$/ },
            {
              name: 'tracker-catalog',
              test: /\/src\/features\/grind\/tracker\/data\/(?:routes|items|icons|formulas|buffArt)\.json$/,
            },
            {
              name: 'tracker-statistics',
              test: /\/src\/features\/grind\/tracker\/data\/(?:monsters|experience|popularity|leaderboard)\.json$/,
            },
            {
              name: 'tracker-rates',
              test: /\/src\/features\/grind\/tracker\/data\/(?:best|itemRates|periods|changes|rates|values)\.json$/,
            },
          ],
        },
      },
    },
  },
})
