export function save(href, filename) {
  const a = document.createElement('a')
  a.download = filename
  a.href = href
  a.click()
}
