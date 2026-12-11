// The embedding model is fixed: 384 dimensions, Cosine distance. Changing it
// means recreating the Qdrant collection and running sync again.
export const EMBEDDING_MODEL = "intfloat/multilingual-e5-small"
export const EMBEDDING_DIMENSIONS = 384

// E5 models were trained with "passage: " on documents and "query: " on
// searches. Document text is composed here; query text is composed in the
// search route, which is the only other place a prefix belongs.
export const PASSAGE_PREFIX = "passage: "
export const QUERY_PREFIX = "query: "

export function embeddingText({ title, description }) {
  const body = String(description ?? "").trim()
  return body ? `${title}. ${body}` : `${title}.`
}

// Qdrant point -> the shape the app renders.
export function toItem(point) {
  return { id: point.id, score: point.score, ...point.payload }
}

// Qdrant point id is items.id, never a separate mapping.
export function toPoint(item) {
  if (item?.id === undefined || item?.id === null) {
    throw new TypeError("item.id is required: it is the Qdrant point id")
  }

  return {
    id: item.id,
    vector: {
      text: `${PASSAGE_PREFIX}${embeddingText(item)}`,
      model: EMBEDDING_MODEL,
    },
    // Inference input is not stored by Qdrant, so the payload carries what the
    // app needs to display a recommendation.
    payload: {
      title: item.title,
      year: item.year,
      description: item.description,
      category: item.category,
      image_url: item.image_url ?? null,
    },
  }
}
