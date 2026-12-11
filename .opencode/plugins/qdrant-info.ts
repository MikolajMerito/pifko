import { readFile } from "node:fs/promises"
import { join } from "node:path"

import { Plugin } from "@opencode/plugin"

export interface QdrantInfoResult {
  collection: string
  status: number
  pointsCount?: number
  vectors?: unknown
  payloadSchema?: unknown
  samples?: unknown[]
  error?: string
}

// Reads QDRANT_URL and QDRANT_API_KEY from backend/.env inside OpenCode's own process.
// The values are used for the request only and are never returned to the model.
async function loadQdrantEnv(root: string): Promise<{ url: string; apiKey: string }> {
  const text = await readFile(join(root, "backend", ".env"), "utf8")
  const env: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line)
    if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, "")
  }
  return { url: (env.QDRANT_URL ?? "").replace(/\/$/, ""), apiKey: env.QDRANT_API_KEY ?? "" }
}

async function qdrantRequest(url: string, apiKey: string, path: string, body?: unknown) {
  const response = await fetch(`${url}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(apiKey ? { "api-key": apiKey } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = (await response.json().catch(() => ({}))) as { result?: any; status?: unknown }
  return { status: response.status, json }
}

async function inspectCollection(root: string, collection: string, limit: number): Promise<QdrantInfoResult> {
  try {
    const { url, apiKey } = await loadQdrantEnv(root)
    if (!url) return { collection, status: 0, error: "QDRANT_URL is missing in backend/.env" }

    const name = encodeURIComponent(collection)
    const info = await qdrantRequest(url, apiKey, `/collections/${name}`)
    if (info.status !== 200) {
      return { collection, status: info.status, error: JSON.stringify(info.json.status ?? info.json) }
    }

    const scroll = await qdrantRequest(url, apiKey, `/collections/${name}/points/scroll`, {
      limit,
      with_payload: true,
      with_vector: false,
    })
    return {
      collection,
      status: info.status,
      pointsCount: info.json.result?.points_count,
      vectors: info.json.result?.config?.params?.vectors,
      payloadSchema: info.json.result?.payload_schema,
      samples: scroll.json.result?.points ?? [],
    }
  } catch (error) {
    return { collection, status: 0, error: error instanceof Error ? error.message : String(error) }
  }
}

export default Plugin.define({
  id: "qdrant-info",
  async setup(ctx) {
    await ctx.tool.transform((editor) => {
      editor.add({
        name: "qdrant_info",
        description:
          "Read-only look at a Qdrant collection used by the backend: point count, vector config, payload indexes and a few sample points (payload only, no vectors). Reads QDRANT_URL and QDRANT_API_KEY from backend/.env; the key is never returned. Use it to debug empty or odd recommendations.",
        input: {
          type: "object",
          properties: {
            collection: {
              type: "string",
              description: "Collection name. Defaults to items.",
            },
            limit: {
              type: "integer",
              minimum: 0,
              maximum: 5,
              description: "How many sample points to return, 0 to 5. Defaults to 3.",
            },
          },
          additionalProperties: false,
        },
        options: { codemode: false },
        execute: async (input) => {
          const { collection = "items", limit = 3 } = input as { collection?: string; limit?: number }
          const result = await inspectCollection(ctx.location.directory, collection, limit)
          return {
            content: JSON.stringify(result),
            metadata: { collection: result.collection, status: result.status },
          }
        },
      })
    })
  },
})
