// A second Vite target for presentation laptops with no local server or network.
import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

const result = await build({
  configFile: false,
  base: './',
  plugins: [react()],
  logLevel: 'error',
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const { output } = Array.isArray(result) ? result[0] : result
const script = output.find((file) => file.type === 'chunk' && file.isEntry)
const styles = output.find((file) => file.fileName.endsWith('.css'))
if (!styles || !script || script.imports.length || script.dynamicImports.length) {
  throw new Error('The offline demo needs a single script and a single stylesheet.')
}
const logo = 'data:image/svg+xml;base64,' + (await readFile('public/sun.svg')).toString('base64')
const html = (await readFile('index.html', 'utf8'))
  .replace('./sun.svg', logo)
  .replace('</head>', () => '<style>' + styles.source + '</style></head>')
  .replace(
    '<script type="module" src="/src/main.tsx"></script>',
    () =>
      '<script type="module">' +
      script.code.replaceAll('./sun.svg', logo).replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
await writeFile('dist/SolarScope-3D.html', html)
console.log('Offline demo ready in dist/SolarScope-3D.html')
