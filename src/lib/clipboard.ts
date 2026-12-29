import { toast } from 'sonner'
export async function copyText(value: string, confirmation = 'Copied') {
  try {
    await navigator.clipboard.writeText(value)
    toast.success(confirmation)
    return true
  } catch {
    const field = document.createElement('textarea')
    field.value = value
    field.style.position = 'fixed'
    field.style.opacity = '0'
    const context = document.querySelector('[role=dialog]') || document.body
    context.appendChild(field)
    field.focus()
    field.select()
    try {
      if (document.execCommand('copy')) {
        toast.success(confirmation)
        return true
      }
    } catch {
      /* Offer the text for manual copy. */
    } finally {
      field.remove()
    }
    toast.error('Clipboard access is blocked.', { description: 'Select and copy the text manually.' })
    return false
  }
}
