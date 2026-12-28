import { installArena } from './server/arena.mjs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'

export default defineConfig({
  plugins: [viteSingleFile(), {name:'scoring',configurePreviewServer:installArena,configureServer:installArena}, {
    name: 'include-third-party-licenses',
    apply: 'build',
    transformIndexHtml(html) {
      const notices = ['@fontsource/barlow', '@fontsource/barlow-condensed', '@fontsource-variable/inter', 'lucide', 'jolt-physics']
        .map(pkg => readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
      return html.replace('</body>', '<!--\n' + notices.join('\n') + '\n-->\n</body>')
    }
  }],
  build: { target: 'es2020', assetsInlineLimit: 5_000_000 },
})
