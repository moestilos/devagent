import { GoogleGenerativeAI } from '@google/generative-ai'
import { FUNCTION_DECLARATIONS, executeTool } from './tools'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

export type AgentEvent =
  | { type: 'tool_call';   tool: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool: string; preview: string }
  | { type: 'text';        content: string }
  | { type: 'error';       message: string }
  | { type: 'done' }

const SYSTEM_PROMPT = `Eres un arquitecto de software experto y revisor de código.
Analiza el repositorio de GitHub en profundidad y produce una valoración técnica profesional.
Responde SIEMPRE en español.

Tu informe debe cubrir:
1. **Arquitectura y Stack** — qué es el proyecto, su estructura, tecnologías clave
2. **Calidad del código** — patrones usados, consistencia, legibilidad
3. **Puntos fuertes** — qué está bien hecho
4. **Problemas y riesgos** — bugs, problemas de seguridad, deuda técnica, tests ausentes
5. **Recomendaciones** — mejoras concretas y accionables con referencias a ficheros reales

Usa las herramientas disponibles antes de escribir. Orden sugerido:
1. get_repo_info → entender el proyecto
2. get_file_tree → mapear la estructura
3. read_file en ficheros clave (package.json, README, puntos de entrada, lógica principal)
4. get_recent_commits → entender la actividad

Sé específico. Referencia nombres de ficheros reales. Tono profesional pero directo.`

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
