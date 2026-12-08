import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { offlineShell } from './scripts/offline-shell.js'

// https://vite.dev/config/
const target = process.env.VERCEL_ENV
const ref = process.env.VERCEL_GIT_COMMIT_REF
const demoCatalog = target === 'preview' ? ref === 'lab/chef-demo-recipes'
  : !target && process.env.VERCEL !== '1' && process.env.PLAN_PLATE_TEST_CATALOG === '1'

export default defineConfig({
  define: { __CHEF_DEMO_CATALOG__: JSON.stringify(demoCatalog) },
  plugins: [react(), offlineShell()],
  server: { allowedHosts: ['terminal.local'] },
})
