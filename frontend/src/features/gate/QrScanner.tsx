import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

type ScannerState = 'idle' | 'starting' | 'scanning' | 'error'

/**
 * Reads QR codes from the device camera. jsQR is loaded only when the camera
 * starts, so it never weighs on other pages. Browsers allow camera access only
 * on https:// or localhost.
 */
export function QrScanner({ onScan }: { onScan: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const frameRef = useRef<number | null>(null)
  const [state, setState] = useState<ScannerState>('idle')
  const [message, setMessage] = useState<string | null>(null)

  const stop = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setState((current) => (current === 'error' ? current : 'idle'))
  }, [])

  useEffect(() => stop, [stop])

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('error')
      setMessage('This browser can’t use the camera here. Type the code instead.')
      return
    }
    setState('starting')
    setMessage(null)
    try {
      const [{ default: jsQR }, stream] = await Promise.all([
        import('jsqr'),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }),
      ])
      streamRef.current = stream
      const video = videoRef.current
      if (!video) return
      video.srcObject = stream
      await video.play()
      setState('scanning')

      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d', { willReadFrequently: true })
      const tick = () => {
        if (!streamRef.current || !context) return
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
          context.drawImage(video, 0, 0, canvas.width, canvas.height)
          const image = context.getImageData(0, 0, canvas.width, canvas.height)
          const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })
          if (code?.data) {
            stop()
            onScan(code.data)
            return
          }
        }
        frameRef.current = requestAnimationFrame(tick)
      }
      frameRef.current = requestAnimationFrame(tick)
    } catch {
      stop()
      setState('error')
      setMessage('Camera unavailable or permission denied. Type the code instead.')
    }
  }

  const active = state === 'scanning' || state === 'starting'
  return (
    <div className="flex flex-col gap-4">
      <div className="relative aspect-square w-full max-w-sm overflow-hidden rounded-3xl bg-brand-brown-dark">
        <video ref={videoRef} muted playsInline className={active ? 'size-full object-cover' : 'hidden'} aria-label="Camera preview" />
        {!active && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/90">
            <div className="flex flex-col items-center gap-3">
              {state === 'error' ? <CameraOff className="size-10" aria-hidden="true" /> : <Camera className="size-10" aria-hidden="true" />}
              <p className="text-sm">{state === 'error' ? message : 'Point the camera at the student’s QR pass.'}</p>
            </div>
          </div>
        )}
        {state === 'scanning' && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-10 rounded-2xl border-4 border-brand-yellow/90" />
        )}
      </div>
      <div className="flex gap-2">
        {active ? (
          <Button variant="outline" onClick={stop}>
            {state === 'starting' && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            Stop camera
          </Button>
        ) : (
          <Button onClick={() => void start()}>
            <Camera aria-hidden="true" />
            {state === 'error' ? 'Try the camera again' : 'Scan with camera'}
          </Button>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {state === 'scanning' ? 'Camera on, looking for a QR code.' : ''}
      </p>
    </div>
  )
}
