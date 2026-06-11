import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  Clock3,
  Download,
  Mic,
  MonitorUp,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ScreenShare,
  Square,
  Trash2,
  Video,
  VolumeX,
} from 'lucide-react'
import './App.css'

type RecordingStatus = 'idle' | 'requesting' | 'recording' | 'ready' | 'error'

type RecentRecording = {
  id: string
  name: string
  duration: number
  createdAt: string
}

const HISTORY_KEY = 'clipfast_recent_recordings'

function getExtensionStorage() {
  return globalThis.chrome?.storage?.local
}

function getExtensionDownloads() {
  return globalThis.chrome?.downloads
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0')
  const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds}`
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function buildFileName() {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  return `clipfast-${stamp}.webm`
}

function App() {
  const [status, setStatus] = useState<RecordingStatus>('idle')
  const [micEnabled, setMicEnabled] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [videoUrl, setVideoUrl] = useState('')
  const [fileName, setFileName] = useState('')
  const [recentRecordings, setRecentRecordings] = useState<RecentRecording[]>([])

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | null>(null)
  const recordingStartedAtRef = useRef<number>(0)

  const statusLabel = useMemo(() => {
    if (status === 'recording') return 'Recording'
    if (status === 'requesting') return 'Waiting for permission'
    if (status === 'ready') return 'Preview ready'
    if (status === 'error') return 'Needs attention'
    return 'Ready'
  }, [status])

  useEffect(() => {
    getExtensionStorage()?.get([HISTORY_KEY], (result) => {
      const saved = result[HISTORY_KEY]
      if (Array.isArray(saved)) {
        setRecentRecordings(saved.slice(0, 5))
      }
    })
  }, [])

  useEffect(() => {
    return () => {
      stopTimer()
      stopStream()
      if (videoUrl) URL.revokeObjectURL(videoUrl)
    }
  }, [videoUrl])

  function stopTimer() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }

  function resetPreview() {
    if (videoUrl) URL.revokeObjectURL(videoUrl)
    setVideoUrl('')
    setFileName('')
    setElapsed(0)
    setErrorMessage('')
    setStatus('idle')
  }

  async function startRecording() {
    resetPreview()
    setStatus('requesting')

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      })

      let micStream: MediaStream | null = null
      if (micEnabled) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
        } catch {
          setErrorMessage('Microphone was unavailable, so ClipFast continued with screen audio only.')
        }
      }

      const tracks = [
        ...displayStream.getVideoTracks(),
        ...displayStream.getAudioTracks(),
        ...(micStream?.getAudioTracks() ?? []),
      ]
      const combinedStream = new MediaStream(tracks)
      streamRef.current = combinedStream
      chunksRef.current = []

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm'
      const recorder = new MediaRecorder(combinedStream, { mimeType })
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }

      recorder.onstop = () => {
        stopTimer()
        stopStream()
        const blob = new Blob(chunksRef.current, { type: 'video/webm' })
        const url = URL.createObjectURL(blob)
        const nextFileName = buildFileName()
        const duration = Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000))
        setVideoUrl(url)
        setFileName(nextFileName)
        setElapsed(duration)
        setStatus('ready')
        saveRecentRecording({
          id: crypto.randomUUID(),
          name: nextFileName,
          duration,
          createdAt: new Date().toISOString(),
        })
      }

      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop()
      })

      recordingStartedAtRef.current = Date.now()
      recorder.start(500)
      setStatus('recording')
      timerRef.current = window.setInterval(() => {
        setElapsed(Math.floor((Date.now() - recordingStartedAtRef.current) / 1000))
      }, 500)
    } catch (error) {
      stopTimer()
      stopStream()
      setStatus('error')
      setErrorMessage(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Screen recording permission was cancelled or denied.'
          : 'ClipFast could not start recording. Please try again.',
      )
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
    }
  }

  function saveRecentRecording(recording: RecentRecording) {
    updateRecentRecordings((current) => [recording, ...current].slice(0, 5))
  }

  function updateRecentRecordings(updater: (current: RecentRecording[]) => RecentRecording[]) {
    setRecentRecordings((current) => {
      const next = updater(current)
      getExtensionStorage()?.set({ [HISTORY_KEY]: next })
      return next
    })
  }

  function deleteRecentRecording(id: string) {
    updateRecentRecordings((current) => current.filter((recording) => recording.id !== id))
  }

  function clearRecentRecordings() {
    updateRecentRecordings(() => [])
  }

  function downloadRecording() {
    if (!videoUrl || !fileName) return

    const downloads = getExtensionDownloads()
    if (downloads?.download) {
      downloads.download({ url: videoUrl, filename: fileName, saveAs: true })
      return
    }

    const link = document.createElement('a')
    link.href = videoUrl
    link.download = fileName
    link.click()
  }

  return (
    <main className="min-h-screen bg-[#f7f6f2] text-[#191917]">
      <div className="mx-auto min-h-screen w-full max-w-[520px] bg-[#f7f6f2] shadow-[0_0_0_1px_rgba(25,25,23,0.06)]">
      <section className="border-b border-[#d8d4ca] bg-[#fffdf8] px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#e84c2a] text-white shadow-sm">
              <Video size={20} strokeWidth={2.4} />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">ClipFast</h1>
              <p className="text-xs font-medium text-[#6c675e]">Screen notes without friction</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-[#d8d4ca] bg-white px-2.5 py-1 text-xs font-medium text-[#4d4841]">
            <span className={status === 'recording' ? 'h-2 w-2 rounded-full bg-[#e84c2a]' : 'h-2 w-2 rounded-full bg-[#2d8f67]'} />
            {statusLabel}
          </div>
        </div>
      </section>

      <section className="px-5 py-5">
        <div className="rounded-lg border border-[#d8d4ca] bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#8a5a42]">Capture mode</p>
              <h2 className="mt-1 text-xl font-semibold">Screen, window, or tab</h2>
              <p className="mt-2 text-sm leading-5 text-[#645f56]">
                Pick exactly what to share, record the walkthrough, preview it, then download the clip.
              </p>
            </div>
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-[#e9f2ee] text-[#1f6b50]">
              <MonitorUp size={23} />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              className="flex items-center justify-center gap-2 rounded-md border border-[#d8d4ca] bg-[#fffdf8] px-3 py-2 text-sm font-semibold text-[#28241f] transition hover:border-[#bdb7ad] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={status === 'recording' || status === 'requesting'}
              onClick={() => setMicEnabled((enabled) => !enabled)}
              type="button"
            >
              {micEnabled ? <Mic size={16} /> : <VolumeX size={16} />}
              {micEnabled ? 'Mic on' : 'Mic off'}
            </button>
            <div className="flex items-center justify-center gap-2 rounded-md border border-[#d8d4ca] bg-[#fffdf8] px-3 py-2 text-sm font-semibold text-[#28241f]">
              <Clock3 size={16} />
              {formatDuration(elapsed)}
            </div>
          </div>

          <div className="mt-4">
            {status === 'recording' ? (
              <button
                className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#191917] px-4 text-sm font-semibold text-white transition hover:bg-[#34302a]"
                onClick={stopRecording}
                type="button"
              >
                <Square size={17} fill="currentColor" />
                Stop recording
              </button>
            ) : (
              <button
                className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#e84c2a] px-4 text-sm font-semibold text-white transition hover:bg-[#d63f20] disabled:cursor-wait disabled:opacity-70"
                disabled={status === 'requesting'}
                onClick={startRecording}
                type="button"
              >
                {status === 'requesting' ? <Pause size={17} /> : <ScreenShare size={17} />}
                {status === 'requesting' ? 'Choose a source...' : 'Start recording'}
              </button>
            )}
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs leading-5 text-[#6c675e]">
            <Radio size={14} className="shrink-0 text-[#2d8f67]" />
            Chrome will ask which screen, window, or tab ClipFast can capture.
          </div>
        </div>

        {errorMessage && (
          <div className="mt-4 rounded-lg border border-[#e9c3b8] bg-[#fff4ef] p-3 text-sm leading-5 text-[#8d2f17]">
            {errorMessage}
          </div>
        )}

        {videoUrl && (
          <div className="mt-4 rounded-lg border border-[#d8d4ca] bg-white p-3 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 size={17} className="text-[#2d8f67]" />
                Preview
              </div>
              <span className="text-xs font-medium text-[#6c675e]">{formatDuration(elapsed)}</span>
            </div>
            <video className="aspect-video w-full rounded-md bg-black" controls src={videoUrl} />
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
              <button
                className="flex h-10 items-center justify-center gap-2 rounded-md bg-[#191917] px-3 text-sm font-semibold text-white transition hover:bg-[#34302a]"
                onClick={downloadRecording}
                type="button"
              >
                <Download size={16} />
                Download WebM
              </button>
              <button
                className="grid h-10 w-10 place-items-center rounded-md border border-[#d8d4ca] bg-[#fffdf8] text-[#28241f] transition hover:border-[#bdb7ad]"
                onClick={resetPreview}
                title="Discard current preview"
                type="button"
              >
                <RotateCcw size={16} />
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 rounded-lg border border-[#d8d4ca] bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent clips</h2>
            {recentRecordings.length > 0 ? (
              <button
                className="text-xs font-semibold text-[#8d2f17] transition hover:text-[#641f0e]"
                onClick={clearRecentRecordings}
                type="button"
              >
                Clear all
              </button>
            ) : (
              <span className="text-xs font-medium text-[#6c675e]">Local metadata</span>
            )}
          </div>
          {recentRecordings.length > 0 ? (
            <div className="space-y-2">
              {recentRecordings.map((recording) => (
                <div key={recording.id} className="flex items-center justify-between rounded-md bg-[#f7f6f2] px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#28241f]">{recording.name}</p>
                    <p className="text-[11px] text-[#6c675e]">{formatDate(recording.createdAt)}</p>
                  </div>
                  <span className="ml-3 rounded-full bg-white px-2 py-1 text-[11px] font-semibold text-[#4d4841]">
                    {formatDuration(recording.duration)}
                  </span>
                  <button
                    className="ml-2 grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#8d2f17] transition hover:bg-[#fff4ef]"
                    onClick={() => deleteRecentRecording(recording.id)}
                    title={`Remove ${recording.name} from history`}
                    type="button"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-md bg-[#f7f6f2] px-3 py-3 text-sm text-[#6c675e]">
              <Play size={16} className="shrink-0" />
              Your last five recording details will appear here.
            </div>
          )}
        </div>
      </section>
      </div>
    </main>
  )
}

export default App
