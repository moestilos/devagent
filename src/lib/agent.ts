import { GoogleGenerativeAI } from '@google/generative-ai'
import { FUNCTION_DECLARATIONS, executeTool } from './tools'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

export type AgentEvent =
  | { type: 'tool_call';   tool: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool: string; preview: string }
  | { type: 'text';        content: string }
  | { type: 'error';       message: string }
  | { type: 'done' }

const SYSTEM_PROMPT = `You are an expert software architect and code reviewer.
Analyze the given GitHub repository thoroughly and produce a professional technical assessment.

Your report must cover:
1. **Architecture & Stack** — what the project is, its structure, key technologies
2. **Code Quality** — patterns used, consistency, readability
3. **Strengths** — what is done well
4. **Issues & Risks** — bugs, security concerns, technical debt, missing tests
5. **Recommendations** — specific, actionable improvements with file references

Use the available tools to explore the repository before writing. Suggested order:
1. get_repo_info → understand the project
2. get_file_tree → map the structure
3. read_file on key files (package.json, README, main entry points, core logic)
4. get_recent_commits → understand activity

Be specific. Reference actual file names. Keep the tone professional but direct.`

export async function runAgent(
  owner: string,
  repo: string,
  onEvent: (event: AgentEvent) => void
): Promise<void> {
  const model = genAI.getGenerativeModel({
    model:             'gemini-2.5-flash',
    systemInstruction: SYSTEM_PROMPT,
    tools:             [{ functionDeclarations: FUNCTION_DECLARATIONS }],
  })

  const chat = model.startChat()
  const MAX_TURNS = 12

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let message: any = `Analyze this GitHub repository: https://github.com/${owner}/${repo}`

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const result   = await chat.sendMessage(message)
    const response = result.response
    const calls    = response.functionCalls()

    // No more tool calls — emit final text and stop
    if (!calls?.length) {
      const text = response.text()
      if (text.trim()) onEvent({ type: 'text', content: text })
      break
    }

    // Execute each tool call, collect responses
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parts: any[] = []

    for (const fc of calls) {
      const input = fc.args as Record<string, unknown>
      onEvent({ type: 'tool_call', tool: fc.name, input })

      try {
        const output  = await executeTool(fc.name, input)
        const preview = output.length > 300 ? output.slice(0, 300) + '…' : output
        onEvent({ type: 'tool_result', tool: fc.name, preview })
        parts.push({ functionResponse: { name: fc.name, response: { result: output } } })
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        onEvent({ type: 'tool_result', tool: fc.name, preview: `Error: ${msg}` })
        parts.push({ functionResponse: { name: fc.name, response: { error: msg } } })
      }
    }

    message = parts
  }
}
