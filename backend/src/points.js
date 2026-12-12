// The embedding model is fixed. Changing it changes the vector size, so the
// Qdrant collection must be recreated and the catalog synced again.
export const EMBEDDING_MODEL = "intfloat/multilingual-e5-small"
export const EMBEDDING_DIMENSIONS = 384

// E5 models were trained with "passage: " on documents and "query: " on
// searches. Document text is composed in listing-points.js; query text is
// composed in listing-search.js.
export const PASSAGE_PREFIX = "passage: "
export const QUERY_PREFIX = "query: "
