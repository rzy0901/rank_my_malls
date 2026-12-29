import { useEffect, useState } from 'react'
import { Download, Share } from 'lucide-react'
export function ImagePreview({ file }: { file: File }) {
  const [src, setSrc] = useState('')
  const [message, report] = useState('')
  const data = { files: [file] }
  const shareAvailable = typeof navigator.share === 'function' && navigator.canShare?.(data)
  useEffect(() => {
    const reader = new FileReader()
    reader.onload = () => setSrc(String(reader.result))
    reader.onerror = () => report('读取预览失败，请重新导出。')
    reader.readAsDataURL(file)
    return () => reader.abort()
  }, [file])
  async function share() {
    try {
      await navigator.share(data)
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError'))
        report('当前浏览器无法分享文件，请长按图片保存。')
    }
  }
  return (
    <>
      <div className="picture-window">
        {src && <img className="preview" src={src} alt="商场罗盘分享图" />}
      </div>
      <p className="fine" role="status">
        {message || '可上下滑动查看全图，长按图片保存或发送给朋友。'}
      </p>
      <div className="flex gap-2">
        {src && (
          <a className={'btn flex-1 ' + (shareAvailable ? '' : 'primary')} download={file.name} href={src}>
            <Download />
            下载 PNG
          </a>
        )}
        {shareAvailable && (
          <button className="btn primary flex-1" onClick={share}>
            <Share />
            分享图片
          </button>
        )}
      </div>
    </>
  )
}
