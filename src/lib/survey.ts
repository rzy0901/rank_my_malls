import type { Profile } from './model'
import type { chartData } from './chartFile'
export type Survey = Profile & {
  version: 1
  exportedAt: string
  city: string
  axes: string[]
  chart?: ReturnType<typeof chartData>
}
export type SurveyWriter = (payload: Survey) => Promise<void>
export function download(blob: Blob, filename: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
// 可注入 Supabase 写入函数，默认仅在本地生成文件。
export async function submitSurvey(payload: Survey, write?: SurveyWriter) {
  if (write) {
    await write(payload)
    return
  }
  download(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    'mall-compass-' + payload.exportedAt.slice(0, 10) + '.json',
  )
}
