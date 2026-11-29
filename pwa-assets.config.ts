import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Icons for the PWA manifest and the home screen, generated from public/icon.svg with
// `pnpm gen:icons`. The output is committed, so builds do not need the image toolchain.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#ffffff' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#ffffff' } },
  },
  images: ['public/icon.svg'],
})
