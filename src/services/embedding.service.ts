import "dotenv/config";

export const EMBEDDING_DIMENSIONS = 768;
const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434";
const DEFAULT_OLLAMA_MODEL = "nomic-embed-text";

export type EmbeddingServiceErrorCode = "INVALID_INPUT" | "API_REQUEST_FAILED" | "INVALID_RESPONSE";

export class EmbeddingServiceError extends Error {
  constructor(
    public readonly code: EmbeddingServiceErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "EmbeddingServiceError";
  }
}

function getOllamaConfig(): { baseUrl: string; model: string } {
  return {
    baseUrl: (process.env.OLLAMA_BASE_URL?.trim() || DEFAULT_OLLAMA_BASE_URL).replace(/\/+$/, ""),
    model: process.env.OLLAMA_EMBEDDING_MODEL?.trim() || DEFAULT_OLLAMA_MODEL,
  };
}

function validateTexts(texts: string[]): void {
  if (texts.length === 0) {
    throw new EmbeddingServiceError("INVALID_INPUT", "At least one text is required to generate embeddings.");
  }
  if (texts.some((text) => typeof text !== "string" || text.trim().length === 0)) {
    throw new EmbeddingServiceError("INVALID_INPUT", "Embedding input texts cannot be empty.");
  }
}

/** Generate one 768-dimensional embedding for a single text. */
export async function generateEmbedding(text: string): Promise<number[]> {
  const [embedding] = await generateEmbeddings([text]);
  if (!embedding) {
    throw new EmbeddingServiceError("INVALID_RESPONSE", "Ollama returned no embedding for the input text.");
  }
  return embedding;
}

/** Generate embeddings for multiple texts in one Ollama API request, preserving input order. */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  validateTexts(texts);
  const { baseUrl, model } = getOllamaConfig();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: texts }),
    });
  } catch (error) {
    throw new EmbeddingServiceError("API_REQUEST_FAILED", "Could not connect to the Ollama embedding API.", {
      cause: error,
    });
  }

  if (!response.ok) {
    throw new EmbeddingServiceError(
      "API_REQUEST_FAILED",
      `Ollama embedding request failed (HTTP ${response.status}).`,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new EmbeddingServiceError("INVALID_RESPONSE", "Ollama returned invalid JSON.", { cause: error });
  }

  if (
    typeof payload !== "object" || payload === null ||
    !("embeddings" in payload) || !Array.isArray(payload.embeddings)
  ) {
    throw new EmbeddingServiceError("INVALID_RESPONSE", "Ollama response did not contain an embeddings array.");
  }

  const embeddings: unknown[] = payload.embeddings;
  if (embeddings.length !== texts.length) {
    throw new EmbeddingServiceError(
      "INVALID_RESPONSE",
      `Ollama returned ${embeddings.length} embeddings for ${texts.length} inputs.`,
    );
  }

  for (const embedding of embeddings) {
    if (
      !Array.isArray(embedding) || embedding.length !== EMBEDDING_DIMENSIONS ||
      !embedding.every((value) => typeof value === "number" && Number.isFinite(value))
    ) {
      throw new EmbeddingServiceError(
        "INVALID_RESPONSE",
        `Each Ollama embedding must contain exactly ${EMBEDDING_DIMENSIONS} finite numeric values.`,
      );
    }
  }

  return embeddings as number[][];
}
