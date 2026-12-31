import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Production builds use relative asset paths, so the same build works at https://jon.doblados.net/pickleme/ and at
// https://pickleme.app/. This is safe because every screen is a query string on index.html (see src/lib/route.ts).
// The dev server keeps /pickleme/, which the test harnesses and the Supabase localhost redirect URL expect.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? './' : '/pickleme/',
}))
