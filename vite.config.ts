import { resolve } from 'node:path'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const root = process.cwd()
  const { GOOGLE_SHEET_DATA_LINK, VIETQR_REFERENCE_PAYLOAD } = loadEnv(mode, root, [
    'GOOGLE_SHEET_DATA_LINK',
    'VIETQR_REFERENCE_PAYLOAD',
  ])

  return {
    plugins: [svelte()],
    define: {
      __GOOGLE_SHEET_DATA_LINK__: JSON.stringify(GOOGLE_SHEET_DATA_LINK ?? ''),
      __VIETQR_REFERENCE_PAYLOAD__: JSON.stringify(VIETQR_REFERENCE_PAYLOAD ?? ''),
    },
    build: {
      rollupOptions: {
        input: {
          summary: resolve(root, 'index.html'),
          transfer: resolve(root, 'transfer/index.html'),
        },
      },
    },
  }
})
