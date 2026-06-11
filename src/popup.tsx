import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Clock3, ExternalLink, Play, Trash2, Video } from 'lucide-react'
import './index.css'
import './App.css'

type RecentRecording = {
  id: string
  name: string
  duration: number
  createdAt: string
}

const HISTORY_KEY = 'clipfast_recent_recordings'

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0')
  const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds}`
}

function openRecorder() {
  const url = chrome.runtime.getURL('index.html')
  chrome.tabs.create({ url })
}

export function Popup() {
  const [recentRecordings, setRecentRecordings] = useState<RecentRecording[]>([])

  useEffect(() => {
    chrome.storage.local.get([HISTORY_KEY], (result) => {
      const saved = result[HISTORY_KEY]
      if (Array.isArray(saved)) setRecentRecordings(saved.slice(0, 3))
    })
  }, [])

  function updateRecentRecordings(updater: (current: RecentRecording[]) => RecentRecording[]) {
    setRecentRecordings((current) => {
      const next = updater(current)
      chrome.storage.local.set({ [HISTORY_KEY]: next })
      return next
    })
  }

  function deleteRecentRecording(id: string) {
    updateRecentRecordings((current) => current.filter((recording) => recording.id !== id))
  }

  return (
    <main className="w-[360px] bg-[#f7f6f2] p-4 text-[#191917]">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#e84c2a] text-white shadow-sm">
          <Video size={20} strokeWidth={2.4} />
        </div>
        <div>
          <h1 className="text-lg font-semibold leading-tight">ClipFast</h1>
          <p className="text-xs font-medium text-[#6c675e]">Recorder opens in a stable tab</p>
        </div>
      </div>

      <button
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#e84c2a] px-4 text-sm font-semibold text-white transition hover:bg-[#d63f20]"
        onClick={openRecorder}
        type="button"
      >
        <ExternalLink size={16} />
        Open recorder
      </button>

      <div className="mt-4 rounded-lg border border-[#d8d4ca] bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent clips</h2>
          <Clock3 size={15} className="text-[#6c675e]" />
        </div>
        {recentRecordings.length > 0 ? (
          <div className="space-y-2">
            {recentRecordings.map((recording) => (
              <div key={recording.id} className="flex items-center justify-between rounded-md bg-[#f7f6f2] px-2.5 py-2">
                <p className="truncate text-xs font-semibold">{recording.name}</p>
                <div className="ml-2 flex shrink-0 items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#6c675e]">{formatDuration(recording.duration)}</span>
                  <button
                    className="grid h-6 w-6 place-items-center rounded-md text-[#8d2f17] transition hover:bg-[#fff4ef]"
                    onClick={() => deleteRecentRecording(recording.id)}
                    title={`Remove ${recording.name} from history`}
                    type="button"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-md bg-[#f7f6f2] px-2.5 py-2 text-xs text-[#6c675e]">
            <Play size={14} />
            No clips recorded yet.
          </div>
        )}
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
)
