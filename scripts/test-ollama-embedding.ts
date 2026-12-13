import { EMBEDDING_DIMENSIONS, generateEmbedding } from "../src/services/embedding.service.js";

async function verifyOllamaEmbedding(): Promise<void> {
  const embedding = await generateEmbedding("hello");

  if (embedding.length !== EMBEDDING_DIMENSIONS || !embedding.every(Number.isFinite)) {
    throw new Error(`Expected ${EMBEDDING_DIMENSIONS} finite numbers, received ${embedding.length}.`);
  }

  console.info(`Ollama embedding check passed (${embedding.length} dimensions).`);
}

verifyOllamaEmbedding().catch((error: unknown) => {
  console.error(
    "Ollama embedding check failed:",
    error instanceof Error ? error.message : "Unknown error.",
  );
  process.exitCode = 1;
});
