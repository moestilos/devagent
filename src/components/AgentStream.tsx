'use client'

import { AgentEvent } from '@/lib/agent'

const TOOL_ICONS: Record<string, string> = {
  get_repo_info:      '📦',
  get_file_tree:      '🗂',
  read_file:          '📄',
  get_recent_commits: '📝',
  get_pull_requests:  '🔀',
}

const TOOL_LABELS: Record<string, string> = {
  get_repo_info:      'Fetching repo metadata',
  get_file_tree:      'Mapping file structure',
  read_file:          'Reading file',
  get_recent_commits: 'Loading commit history',
  get_pull_requests:  'Checking pull requests',
}

interface ToolStep {
  tool:    string
  input:   Record<string, unknown>
  preview: string | null
  status:  'running' | 'done' | 'error'
}

interface Props {
  events: AgentEvent[]
  done:   boolean
}

export default function AgentStream({ events, done }: Props) {
  const steps: ToolStep[] = []
  const textBlocks: string[] = []

  for (const e of events) {
    if (e.type === 'tool_call') {
      steps.push({ tool: e.tool, input: e.input, preview: null, status: 'running' })
    } else if (e.type === 'tool_result') {
      const last = [...steps].reverse().find(s => s.tool === e.tool && s.status === 'running')
      if (last) {
        last.preview = e.preview
        last.status  = e.preview.startsWith('Error:') ? 'error' : 'done'
      }
    } else if (e.type === 'text') {
      textBlocks.push(e.content)
    }
  }

  const report = textBlocks.join('\n\n')

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">

      {/* Tool call log */}
      {steps.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden">
          <div className="px-4 py-2 border-b border-zinc-800 flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs text-zinc-400 font-mono uppercase tracking-widest">
              Agent trace
            </span>
          </div>
          <div className="divide-y divide-zinc-800/60">
            {steps.map((step, i) => (
              <div key={i} className="px-4 py-3 flex items-start gap-3">
                <span className="text-base mt-0.5 select-none">
                  {TOOL_ICONS[step.tool] ?? '🔧'}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-zinc-200">
                      {TOOL_LABELS[step.tool] ?? step.tool}
                    </span>
                    {step.input.path != null && (
                      <code className="text-xs text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded font-mono">
                        {String(step.input.path)}
                      </code>
                    )}
                    <span className={`ml-auto text-xs font-mono ${
                      step.status === 'running' ? 'text-amber-400 animate-pulse' :
                      step.status === 'error'   ? 'text-red-400' :
                      'text-emerald-400'
                    }`}>
                      {step.status === 'running' ? '●  running' :
                       step.status === 'error'   ? '✗  error'   : '✓  done'}
                    </span>
                  </div>
                  {step.preview && step.status !== 'running' && (
                    <p className="mt-1 text-xs text-zinc-500 font-mono leading-relaxed line-clamp-2">
                      {step.preview}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {/* Spinner if not done */}
            {!done && (
              <div className="px-4 py-3 flex items-center gap-3">
                <span className="w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                <span className="text-sm text-zinc-500">Analyzing…</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Final report */}
      {report && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden">
          <div className="px-4 py-2 border-b border-zinc-800 flex items-center gap-2">
            <span className="text-emerald-400">✦</span>
            <span className="text-xs text-zinc-400 font-mono uppercase tracking-widest">
              Analysis report
            </span>
          </div>
          <div className="px-6 py-5">
            <ReportMarkdown content={report} />
          </div>
        </div>
      )}
    </div>
  )
}

// Minimal markdown renderer — headings, bold, bullets
function ReportMarkdown({ content }: { content: string }) {
  const lines = content.split('\n')

  return (
    <div className="space-y-1 text-sm leading-relaxed">
      {lines.map((line, i) => {
        if (line.startsWith('## '))  return <h2 key={i} className="text-base font-bold text-white mt-5 mb-1">{line.slice(3)}</h2>
        if (line.startsWith('### ')) return <h3 key={i} className="text-sm font-semibold text-zinc-200 mt-3 mb-0.5">{line.slice(4)}</h3>
        if (line.startsWith('# '))  return <h1 key={i} className="text-lg font-bold text-white mt-4 mb-2">{line.slice(2)}</h1>
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={i} className="flex gap-2 text-zinc-300">
              <span className="text-emerald-500 mt-0.5 shrink-0">▸</span>
              <span dangerouslySetInnerHTML={{ __html: renderInline(line.slice(2)) }} />
            </div>
          )
        }
        if (line.trim() === '') return <div key={i} className="h-2" />
        return (
          <p key={i} className="text-zinc-300"
            dangerouslySetInnerHTML={{ __html: renderInline(line) }} />
        )
      })}
    </div>
  )
}

function renderInline(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
    .replace(/`(.+?)`/g, '<code class="text-amber-400 bg-amber-400/10 px-1 rounded font-mono text-xs">$1</code>')
    .replace(/\*(.+?)\*/g, '<em class="text-zinc-300">$1</em>')
}
