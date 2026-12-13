import type { NextFunction, Request, Response } from "express";
import { EmbeddingServiceError } from "../services/embedding.service.js";
import { OllamaChatError } from "../services/ollama-chat.service.js";
import { askDocuments } from "../services/ask.service.js";

const DEFAULT_RESULT_LIMIT = 5;
const MAX_RESULT_LIMIT = 20;
const MAX_QUERY_LENGTH = 8_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function ask(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  const { query, documentId, limit } = request.body ?? {};

  if (typeof query !== "string" || query.trim().length === 0) {
    response.status(400).json({ success: false, message: "A non-empty 'query' string is required." });
    return;
  }
  if (query.length > MAX_QUERY_LENGTH) {
    response.status(400).json({
      success: false,
      message: `Query must be ${MAX_QUERY_LENGTH} characters or fewer.`,
    });
    return;
  }
  if (documentId !== undefined && (typeof documentId !== "string" || !UUID_PATTERN.test(documentId))) {
    response.status(400).json({ success: false, message: "'documentId' must be a valid UUID when provided." });
    return;
  }
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > MAX_RESULT_LIMIT)) {
    response.status(400).json({
      success: false,
      message: `'limit' must be an integer between 1 and ${MAX_RESULT_LIMIT}.`,
    });
    return;
  }

  try {
    const result = await askDocuments(query.trim(), {
      documentId,
      limit: limit ?? DEFAULT_RESULT_LIMIT,
    });
    response.status(200).json({
      success: true,
      query: query.trim(),
      answer: result.answer,
      count: result.sources.length,
      sources: result.sources,
    });
  } catch (error) {
    if (error instanceof EmbeddingServiceError) {
      response.status(502).json({
        success: false,
        message: "Could not generate a query embedding with Ollama.",
      });
      return;
    }
    if (error instanceof OllamaChatError) {
      response.status(502).json({ success: false, message: "Could not generate an answer with Ollama." });
      return;
    }
    next(error);
  }
}
