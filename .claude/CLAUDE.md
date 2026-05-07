# DevAgent — Convenciones del proyecto

## Qué es
Agente IA que analiza repositorios de GitHub. El usuario pega una URL → el agente usa herramientas
(GitHub API) de forma autónoma → genera un informe técnico en streaming.

## Stack
- Next.js 15 App Router + TypeScript strict
- Tailwind CSS (sin componentes de terceros)
- Anthropic SDK (`claude-sonnet-4-6`) con tool use
- GitHub REST API (sin SDK, fetch directo)
- Deploy: Vercel

## Estructura clave
- `src/lib/agent.ts` — loop agente: llama Claude, ejecuta tools, itera hasta `end_turn`
- `src/lib/tools/index.ts` — definiciones de tools para Anthropic + implementaciones
- `src/lib/github.ts` — cliente GitHub (parse URL, fetch autenticado)
- `src/app/api/analyze/route.ts` — endpoint POST → ReadableStream de eventos JSON
- `src/components/AgentStream.tsx` — UI de streaming: trace de tool calls + report

## Protocolo de streaming
El API emite líneas JSON newline-delimited:
```
{"type":"tool_call",   "tool":"get_file_tree", "input":{...}}
{"type":"tool_result", "tool":"get_file_tree", "preview":"src/\n  app/..."}
{"type":"text",        "content":"## Analysis\n..."}
{"type":"done"}
{"type":"error",       "message":"..."}
```

## Env vars
- `ANTHROPIC_API_KEY` — requerida
- `GITHUB_TOKEN` — opcional, sube rate limit de 60 a 5000 req/h
