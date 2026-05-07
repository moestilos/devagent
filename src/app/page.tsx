'use client'

import { useState, useRef, useCallback } from 'react'
import AgentStream from '@/components/AgentStream'
import { AgentEvent } from '@/lib/agent'

const EXAMPLE_REPOS = [
  'https://github.com/moestilos/kaladim',
  'https://github.com/moestilos/estiumsew',
  'https://github.com/moestilos/cosas-que-hacer',
]

export default function Home() {
  const [repoUrl,  setRepoUrl]  = useState('')
  const [events,   setEvents]   = useState<AgentEvent[]>([])
  const [running,  setRunning]  = useState(false)
  const [done,     setDone]     = useState(false)
  const [error,    setError]    = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const analyze = useCallback(async (url?: string) => {
    const target = (url ?? repoUrl).trim()
    if (!target) return

    if (url) setRepoUrl(url)
    setEvents([])
    setDone(false)
    setError(null)
    setRunning(true)

    abortRef.current?.abort()
    abortRef.current = new AbortController()

    try {
      const res = await fetch('/api/analyze', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ repoUrl: target }),
        signal:  abortRef.current.signal,
      })

      if (!res.ok || !res.body) {
        setError((await res.text()) || 'Server error')
        return
      }

      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let   buffer  = ''

      while (true) {
        const { value, done: streamDone } = await reader.read()
        if (streamDone) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.trim()) continue
          try {
            const event = JSON.parse(line) as AgentEvent
            if (event.type === 'done')  { setDone(true); break }
            if (event.type === 'error') { setError(event.message); break }
            setEvents(prev => [...prev, event])
          } catch { /* malformed line */ }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setError((err as Error).message)
    } finally {
      setRunning(false)
    }
  }, [repoUrl])

  const reset = () => { setEvents([]); setDone(false); setError(null); setRepoUrl('') }
  const hasResults = events.length > 0

  return (
    <main className="min-h-screen bg-zinc-950 text-white">

      {/* Nav */}
      <nav className="border-b border-zinc-800/60 px-6 py-4 flex items-center gap-3">
        <div className="w-7 h-7 rounded-md bg-emerald-500 flex items-center justify-center text-zinc-950 font-bold text-sm select-none">
          D
        </div>
        <span className="font-semibold tracking-tight">DevAgent</span>
        <span className="ml-2 text-xs text-zinc-500 font-mono hidden sm:inline">
          AI-powered repo analysis
        </span>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-16 flex flex-col gap-12">

        {/* Hero — only before first run */}
        {!hasResults && !running && (
          <div className="text-center space-y-4">
            <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono px-3 py-1.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Powered by Claude + GitHub API
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
              Analyze any{' '}
              <span className="text-emerald-400">GitHub repo</span>
              <br />with an AI agent
            </h1>
            <p className="text-zinc-400 max-w-xl mx-auto text-base leading-relaxed">
              Paste a repository URL. The agent explores the codebase autonomously —
              reads files, maps structure, checks commits — then delivers a professional
              technical assessment.
            </p>
          </div>
        )}

        {/* Input */}
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="url"
              value={repoUrl}
              onChange={e => setRepoUrl(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !running && analyze()}
              placeholder="https://github.com/owner/repo"
              className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-4 py-3 text-sm
                         text-white placeholder-zinc-500 font-mono
                         focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40
                         transition-colors"
            />
            <button
              onClick={() => running ? abortRef.current?.abort() : analyze()}
              disabled={!running && !repoUrl.trim()}
              className="px-5 py-3 rounded-lg font-semibold text-sm transition-colors whitespace-nowrap
                         disabled:opacity-40 disabled:cursor-not-allowed
                         bg-emerald-500 text-zinc-950 hover:bg-emerald-400 active:bg-emerald-600"
            >
              {running ? 'Stop' : 'Analyze →'}
            </button>
          </div>

          {/* Example repos */}
          {!hasResults && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-zinc-600">Examples:</span>
              {EXAMPLE_REPOS.map(r => (
                <button
                  key={r}
                  onClick={() => analyze(r)}
                  disabled={running}
                  className="text-xs text-zinc-500 hover:text-emerald-400 font-mono
                             disabled:opacity-40 transition-colors"
                >
                  {r.replace('https://github.com/', '')}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400 font-mono">
            ✗ {error}
          </div>
        )}

        {/* Agent output */}
        {(hasResults || running) && (
          <AgentStream events={events} done={done} />
        )}

        {/* Reset */}
        {done && (
          <div className="text-center">
            <button
              onClick={reset}
              className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors underline underline-offset-4"
            >
              Analyze another repo
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
