export function download(name: string, data: Blob | string, type = 'application/json') {
  const file = data instanceof Blob ? data : new Blob([data], { type })
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
