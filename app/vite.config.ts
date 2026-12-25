/// <reference types="vitest/config" />

import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServiceWorker } from './pwa/service-worker-template.ts'

const configDir = path.dirname(fileURLToPath(import.meta.url))

const appShellServiceWorker = (): Plugin => ({
  name: 'writingi-app-shell-service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const appShellUrls = [...new Set([
      '/',
      ...Object.values(bundle)
        .map(({ fileName }) => `/${fileName}`)
        .filter((fileName) => !fileName.endsWith('.map')),
      '/manifest.webmanifest',
      '/favicon.svg',
      '/writingi-app-icon.svg',
    ])]
    const cacheVersion = createHash('sha256')
      .update(appShellUrls.join('|'))
      .digest('hex')
      .slice(0, 12)

    this.emitFile({
      type: 'asset',
      fileName: 'service-worker.js',
      source: createServiceWorker({
        appShellUrls,
        cacheName: `writingi-app-shell-${cacheVersion}`,
      }),
    })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), appShellServiceWorker()],
  // Local PDF.js patches can change without a lockfile change. Serve the
  // installed ESM directly so split readers always use the patched viewer.
  optimizeDeps: { exclude: ['pdfjs-dist'] },
  server: {
    fs: {
      allow: [path.resolve(configDir, '..')],
    },
    proxy: {
      '/api': 'http://localhost:8002',
      '/health': 'http://localhost:8002',
    },
  },
  test: {
    maxWorkers: 2,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: [
            'server/**/*.test.ts',
            'pwa/service-worker-template.test.ts',
            'src/__tests__/suggestionCardPlacement.test.ts',
            'src/assistant-ui/bubble-rewrite-request.test.ts',
            'src/assistant-ui/chat-runtime.test.ts',
            'src/assistant-ui/suggestion-slash-commands.test.ts',
            'src/assistant-ui/transcript.test.ts',
            'src/components/floatingPopoverPosition.test.ts',
            'src/connectivity/**/*.test.ts',
            'src/deeplinks.test.ts',
            'src/onboarding/**/*.test.ts',
            'src/utils/**/*.test.ts',
          ],
          exclude: [
            'src/utils/support-gate.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          setupFiles: path.resolve(configDir, 'src/test/setup-dom.ts'),
          include: [
            'src/pwa/file-launch.test.ts',
            'src/components/ContextMenu.test.tsx',
            'src/__tests__/suggestions.test.ts',
            'src/assistant/model-catalog.test.ts',
            'src/pwa/offline-app.test.ts',
            'src/settings/**/*.test.ts',
            'src/styles/editor.test.tsx',
            'src/utils/support-gate.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          environment: 'jsdom',
          setupFiles: path.resolve(configDir, 'src/setupTests.ts'),
          include: [
            'src/__tests__/App*.test.tsx',
            'src/__tests__/browser-file-access.test.ts',
            'src/__tests__/ChatPanel.test.tsx',
            'src/__tests__/EditorPanel.test.tsx',
            'src/__tests__/ExplorerPanel.test.tsx',
            'src/__tests__/react-complex-tree.contract.test.tsx',
            'src/__tests__/GlobalTooltipLayer.test.tsx',
            'src/assistant-ui/*.integration.test.tsx',
            'src/assistant-ui/indexeddb-thread-adapter.test.ts',
            'src/components/fixtures/pdf-fixtures.test.ts',
            'src/components/PdfViewerTab.test.tsx',
          ],
        },
      },
    ],
  },
})
