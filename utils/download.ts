export function downloadFile(content: string, filename: string, mimeType = "text/plain") {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)

  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}

export function downloadCSV(content: string, filename: string) {
  downloadFile(content, filename, "text/csv")
}

export function downloadHTML(content: string, filename: string) {
  downloadFile(content, filename, "text/html")
}
