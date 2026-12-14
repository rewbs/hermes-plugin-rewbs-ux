const {createRequire} = require('node:module')
const {resolve} = require('node:path')
const desktop = createRequire(resolve(process.argv[2], 'package.json'))
const {buildSync} = desktop('esbuild')
const {outputFiles} = buildSync({entryPoints:['src/index.tsx'], bundle:true, jsx:'automatic', format:'esm',
  external:['@hermes/plugin-sdk','react','react/jsx-runtime'],loader:{'.css':'text'},write:false})
// Older shells do not export the new components. Namespace access keeps a rollback loadable.
const code = outputFiles[0].text.replace(/import \{([^}]+)\} from "@hermes\/plugin-sdk";/g, (_, names) =>
  `const {${names.replaceAll(' as ', ': ')}} = sdk;`)
require('node:fs').writeFileSync('plugin.js', code)
