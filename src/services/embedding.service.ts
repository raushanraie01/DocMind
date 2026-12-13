import "dotenv/config";
import OpenAI from "openai";

export const EMBEDDING_DIMENSIONS = 1536;
const EMBEDDING_MODEL = "text-embedding-3-small";

export type EmbeddingServiceErrorCode =
  | "MISSING_API_KEY"
  | "INVALID_INPUT"
  | "API_REQUEST_FAILED"
  | "INVALID_RESPONSE";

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

let client: OpenAI | undefined;

function getClient(): OpenAI {
  if (client) return client;

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new EmbeddingServiceError(
      "MISSING_API_KEY",
      "OPENAI_API_KEY must be configured before generating embeddings.",
    );
  }

  // Create the SDK client lazily so importing this service does not require a key.
  client = new OpenAI({ apiKey });
  return client;
}

function validateTexts(texts: string[]): void {
  if (texts.length === 0) {
    throw new EmbeddingServiceError("INVALID_INPUT", "At least one text is required to generate embeddings.");
  }
  if (texts.some((text) => text.trim().length === 0)) {
    throw new EmbeddingServiceError("INVALID_INPUT", "Embedding input texts cannot be empty.");
  }
}

/** Generate one 1536-dimensional embedding for a single text. */
export async function generateEmbedding(text: string): Promise<number[]> {
  const [embedding] = await generateEmbeddings([text]);
  if (!embedding) {
    throw new EmbeddingServiceError("INVALID_RESPONSE", "OpenAI returned no embedding for the input text.");
  }
  return embedding;
}

/** Generate embeddings in one OpenAI API request, preserving input order. */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  validateTexts(texts);

  try {
    const response = await getClient().embeddings.create({
      model: EMBEDDING_MODEL,
      input: texts,
      dimensions: EMBEDDING_DIMENSIONS,
      encoding_format: "float",
    });

    if (response.data.length !== texts.length) {
      throw new EmbeddingServiceError(
        "INVALID_RESPONSE",
        `OpenAI returned ${response.data.length} embeddings for ${texts.length} inputs.`,
      );
    }

    const embeddings = new Array<number[] | undefined>(texts.length);
    for (const item of response.data) {
      if (item.index < 0 || item.index >= texts.length || embeddings[item.index] !== undefined) {
        throw new EmbeddingServiceError("INVALID_RESPONSE", "OpenAI returned invalid embedding indexes.");
      }
      if (item.embedding.length !== EMBEDDING_DIMENSIONS || !item.embedding.every(Number.isFinite)) {
        throw new EmbeddingServiceError(
          "INVALID_RESPONSE",
          `OpenAI returned an embedding with an invalid dimension; expected ${EMBEDDING_DIMENSIONS}.`,
        );
      }
      embeddings[item.index] = item.embedding;
    }

    if (embeddings.some((embedding) => embedding === undefined)) {
      throw new EmbeddingServiceError("INVALID_RESPONSE", "OpenAI returned an incomplete embedding response.");
    }

    return embeddings as number[][];
  } catch (error) {
    if (error instanceof EmbeddingServiceError) throw error;

    const status = error instanceof OpenAI.APIError ? ` (HTTP ${error.status})` : "";
    throw new EmbeddingServiceError(
      "API_REQUEST_FAILED",
      `OpenAI embeddings request failed${status}.`,
      { cause: error },
    );
  }
}
