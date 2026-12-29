import { readFile } from 'node:fs/promises'

export function marketFile(name) {
  return readFile(new URL('./snapshots/' + name + '.json.gz', import.meta.url))
}
