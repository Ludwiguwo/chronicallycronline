import { parseDocument } from 'htmlparser2'
import { selectAll } from 'css-select'
import { textContent } from 'domutils'

/** These three helpers read a parsed document without executing markup or fetching subresources. */
export { parseDocument }
export const select = (root, selector) => selectAll(selector, root)
export const text = (root, selector) => textContent(selector ? select(root, selector) : root)
export const first = (root, selector) => select(root, selector)[0]
