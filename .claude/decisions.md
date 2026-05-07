# ADRs — DevAgent

## ADR-001: Streaming propio en lugar de Anthropic stream
**Decisión:** API route emite eventos JSON propios (tool_call, tool_result, text, done) en lugar
de hacer proxy del stream de Anthropic.
**Por qué:** El loop agente requiere múltiples turnos (tool_use → tool_result → continuar). El
streaming de Anthropic opera por turno, no por sesión. Emitir eventos propios da control total
sobre qué mostrar en la UI en cada momento del loop.

## ADR-002: Sin LangChain ni abstracciones de agentes
**Decisión:** Loop agente implementado a mano (~40 líneas en `agent.ts`).
**Por qué:** Demuestra comprensión profunda del protocolo tool_use. LangChain añade complejidad y
oculta el funcionamiento real. Para un portfolio técnico, hacerlo desde cero es más valioso.

## ADR-003: GitHub REST API sin SDK
**Decisión:** Fetch directo a `api.github.com` en lugar de usar `@octokit/rest`.
**Por qué:** Solo usamos 5 endpoints específicos. Sin SDK = sin dependencia adicional, código más
legible, fácil de auditar en una entrevista.

## ADR-004: claude-sonnet-4-6 como modelo
**Decisión:** Usar Sonnet 4.6 en lugar de Opus.
**Por qué:** Balance coste/capacidad. Para análisis de repos públicos Sonnet es más que suficiente.
Fácil de cambiar a Opus si se necesita mayor profundidad.
