import { searchDocuments, type DocumentSearchOptions, type DocumentSearchResult } from "./search.service.js";
import { generateAnswer } from "./ollama-chat.service.js";

export interface AskResult {
  answer: string;
  sources: DocumentSearchResult[];
}

/** Retrieve relevant document chunks, then generate an answer grounded in them. */
export async function askDocuments(
  question: string,
  options: DocumentSearchOptions = {},
): Promise<AskResult> {
  const sources = await searchDocuments(question, options);
  if (sources.length === 0) {
    return {
      answer: "I couldn't find relevant information in the selected document(s).",
      sources: [],
    };
  }

  const answer = await generateAnswer(
    question,
    sources.map(({ documentName, chunkIndex, content }) => ({
      documentName,
      chunkIndex,
      content,
    })),
  );

  return { answer, sources };
}
