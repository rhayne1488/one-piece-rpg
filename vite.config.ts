/*! Open Historia — portions (dev API proxy + version stamp) © 2026 Nicholas Krol, MIT (see LICENSE). */
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

// Identifies THIS web build. It is baked into the bundle (VITE_WEB_BUILD) and written
// to version.json beside it, so a running page can tell whether the copy of the site
// it booted from is still the one being served. Computed once per build so both halves
// always agree. A plain timestamp is enough — it only ever has to differ from the last
// deploy and compare as "newer".
const WEB_BUILD_ID = String(Date.now())
// The GitHub Pages deploy builds the desktop runtime (not --mode web) but is still a website
// that phones keep open, so it sets STAMP_WEB_BUILD=1 to get the same update banner.
const STAMP = process.env.STAMP_WEB_BUILD === '1'

// Emits version.json into the web build output. Deployed as /play/version.json (the
// assemble step copies dist-web wholesale), which is what the update banner polls.
const emitWebVersion = (isWeb: boolean) => {
  let outDir = 'dist'
  return {
    name: 'oh-web-version',
    apply: 'build' as const,
    configResolved(config: { build: { outDir: string } }) {
      outDir = config.build.outDir
    },
    closeBundle() {
      if (!isWeb) return
      fs.writeFileSync(
        path.resolve(outDir, 'version.json'),
        JSON.stringify({ build: WEB_BUILD_ID }),
      )
    },
  }
}

// https://vite.dev/config/
// `--mode web` (npm run build:web / build:site / dev:web) builds the website; any
// other mode builds the local/desktop app that ships in "Download for Windows".
export default defineConfig(({ mode }) => ({
  define: {
    // Empty off the web, which is what keeps the banner inert on desktop/dev.
    'import.meta.env.VITE_WEB_BUILD': JSON.stringify(mode === 'web' || STAMP ? WEB_BUILD_ID : ''),
  },
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
    emitWebVersion(mode === 'web' || STAMP),
  ],
  // Proxy API calls (the AI relay) to the Express server during `npm run dev`.
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
        },
      },
    },
  },
}))
