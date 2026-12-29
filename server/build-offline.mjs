// Run after Vite emits its production bundles. Only the public application
// shell, interface assets and locally hosted artwork belong in this cache.
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const template = await readFile(new URL('./offline-worker.js', import.meta.url), 'utf8')
const include =
  /^(?:index\.html|crest\.svg|icon-(?:192|512)\.png|manifest\.webmanifest|assets\/[\w.-]+\.(?:js|css|woff2)|assets\/market-directory-[\w-]+\.json|(?:looks|images\/(?:art|bosses|classes|rewards))\/[\w.-]+\.webp)$/
const output = (await readdir(root, { recursive: true }))
  .map((file) => file.replaceAll('\\', '/'))
  .sort()
const files = output.filter(file=>include.test(file))
// Keep the full set of small images available without thousands of separate
// install requests. Offsets refer to the unmodified files following the index.
const artwork = output.filter(path=>/^gear\/[\w./-]+\.(?:png|webp|svg)$/.test(path))
const slices = {}
const chunks = []
let offset=0
for(const file of artwork){
  const image=await readFile(join(root,file))
  slices['/'+file]=[offset,offset+image.length]
  chunks.push(image)
  offset+=image.length
}
const index = Buffer.from(JSON.stringify(slices))
const header = Buffer.alloc(4)
header.writeUInt32LE(index.length)
const bundle = Buffer.concat([header,index,...chunks])
const gearFile='assets/planner-art-'+createHash('sha256').update(bundle).digest('hex').slice(0,20)+'.bin'
await writeFile(join(root,gearFile),bundle)
files.push(gearFile)
if (!files.includes('index.html') || !files.some((file) => file.startsWith('assets/index-') && file.endsWith('.js')))
  throw new Error('Production entry not found.')
const signature = createHash('sha256').update(template)
let bytes = 0
for (const file of files) {
  const body = await readFile(join(root, file))
  signature.update(file).update(body)
  bytes += body.length
}
const build = {
  name: 'cronline-public-' + signature.digest('hex').slice(0, 20),
  paths: files.map((file) => '/' + file),
  gear: '/'+gearFile,
  bytes,
}
await writeFile(join(root, 'offline-worker.js'), 'const build = ' + JSON.stringify(build) + '\n' + template)
console.log('Offline tools · ' + files.length + ' public files · ' + (bytes / 1048576).toFixed(1) + ' MiB')
