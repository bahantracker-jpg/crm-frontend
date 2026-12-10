import api from '@/api/client'

/** Fetch an authenticated file (PDF/CSV) and save it under `filename`. */
export async function downloadFile(path: string, filename: string, params?: Record<string, string | number>) {
  const response = await api.get(path, { responseType: 'blob', params })
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const downloadCsv = downloadFile
