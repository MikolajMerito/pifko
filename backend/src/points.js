// The embedding model is fixed: 384 dimensions, Cosine distance. Changing it
// means recreating the Qdrant collection and running sync again.
export const EMBEDDING_MODEL = "intfloat/multilingual-e5-small"
export const EMBEDDING_DIMENSIONS = 384

// E5 models were trained with "passage: " on documents and "query: " on
// searches. We only ever embed documents (recommend queries reuse stored
// vectors), so the passage prefix lives here and nowhere else.
export function embeddingText({ title, overview }) {
  const body = String(overview ?? "").trim()
  return body ? `${title}. ${body}` : `${title}.`
}

// Qdrant point id is items.id, never a separate mapping.
export function toPoint(item) {
  if (item?.id === undefined || item?.id === null) {
    throw new TypeError("item.id is required: it is the Qdrant point id")
  }

  return {
    id: item.id,
    vector: {
      text: `passage: ${embeddingText(item)}`,
      model: EMBEDDING_MODEL,
    },
    // Inference input is not stored by Qdrant, so the payload carries what the
    // app needs to display a recommendation.
    payload: {
      title: item.title,
      year: item.year,
      overview: item.overview,
    },
  }
}
