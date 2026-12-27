import { build } from 'vite'
import { fileURLToPath, pathToFileURL } from 'node:url'
export async function buildWeb(alias = {}) {
  process.env.GROQ_API_KEY = 'twiggy-private-canary'
  process.env.DATABASE_URL = 'twiggy-private-canary'
  await build({
    root: fileURLToPath(new URL('../apps/web/', import.meta.url)),
    resolve: { alias },
    configFile: false,
    envDir: false,
    plugins: [
      {
        name: 'client-boundary',
        generateBundle(_, bundle) {
          for (const output of Object.values(bundle)) {
            if (output.type !== 'chunk') continue
            for (const module of Object.keys(output.modules)) {
              const path = module.replaceAll('\\', '/')
              if (path.includes('/node_modules/')) {
                const dependency = path.split('/node_modules/').at(-1)
                if (!/^(?:zod|react|react-dom|scheduler|@twiggy\/contracts)\//.test(dependency))
                  throw Error('Unapproved client dependency')
              } else if (/\/(?:apps\/server|tests|probes|evals)\//.test(path))
                throw Error('Server module in client graph')
            }
          }
        },
      },
    ],
  })
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await buildWeb()
