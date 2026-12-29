import { parseDocument, select, text } from '../server/html.mjs'

// Scope assertions to actual rendered nodes, including empty fragments.
export function load(markup) {
  const root = parseDocument('<body>' + markup + '</body>')
  function nodes(items) {
    const eq = (i) => nodes(items.at(i) ? [items.at(i)] : [])
    return {
      length: items.length,
      text: () => text(items),
      attr: (name) => items[0]?.attribs[name],
      eq,
      first: () => eq(0),
      last: () => eq(-1),
      toArray: () => items,
      find: (selector) => nodes(items.flatMap((item) => select(item, selector))),
    }
  }
  return (query) => nodes(typeof query === 'string' ? select(root, query) : [query])
}
