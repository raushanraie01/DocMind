import { constants } from "node:fs";
import { access, readFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { PDFParse } from "pdf-parse";

export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
}

export interface PdfExtractionResult {
  text: string;
  totalPages: number;
  pages: ExtractedPdfPage[];
}

export type PdfExtractionErrorCode =
  | "FILE_NOT_FOUND"
  | "FILE_NOT_ACCESSIBLE"
  | "FILE_OUTSIDE_UPLOADS"
  | "FILESYSTEM_ERROR"
  | "INVALID_PDF"
  | "NO_EXTRACTABLE_TEXT";

export class PdfExtractionError extends Error {
  constructor(
    public readonly code: PdfExtractionErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "PdfExtractionError";
  }
}

function isInsideDirectory(directory: string, filePath: string): boolean {
  const pathFromDirectory = relative(directory, filePath);
  return pathFromDirectory === "" ||
    (!pathFromDirectory.startsWith(`..${sep}`) && pathFromDirectory !== ".." && !isAbsolute(pathFromDirectory));
}

function filesystemError(error: unknown, filePath: string): PdfExtractionError {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : undefined;

  if (code === "ENOENT" || code === "ENOTDIR") {
    return new PdfExtractionError("FILE_NOT_FOUND", `PDF file was not found: ${filePath}`, { cause: error });
  }
  if (code === "EACCES" || code === "EPERM") {
    return new PdfExtractionError("FILE_NOT_ACCESSIBLE", `PDF file is not readable: ${filePath}`, { cause: error });
  }
  return new PdfExtractionError("FILESYSTEM_ERROR", `Could not read PDF file: ${filePath}`, { cause: error });
}

/** Read and extract text from an uploaded PDF, preserving text for each page. */
export async function extractPdfText(filePath: string): Promise<PdfExtractionResult> {
  const absolutePath = resolve(filePath);
  const uploadDirectory = resolve(process.cwd(), "uploads");

  if (!isInsideDirectory(uploadDirectory, absolutePath)) {
    throw new PdfExtractionError(
      "FILE_OUTSIDE_UPLOADS",
      "PDF extraction is limited to files in the uploads directory.",
    );
  }

  try {
    await access(absolutePath, constants.R_OK);
  } catch (error) {
    throw filesystemError(error, absolutePath);
  }

  let data: Buffer;
  try {
    data = await readFile(absolutePath);
  } catch (error) {
    throw filesystemError(error, absolutePath);
  }

  // PDF readers permit a small preamble before the PDF header (ISO 32000).
  if (data.subarray(0, 1024).indexOf(Buffer.from("%PDF-")) === -1) {
    throw new PdfExtractionError("INVALID_PDF", "The uploaded file does not have a valid PDF header.");
  }

  const parser = new PDFParse({ data });
  let parsedText: Awaited<ReturnType<typeof parser.getText>>;
  try {
    parsedText = await parser.getText();
  } catch (error) {
    throw new PdfExtractionError("INVALID_PDF", "The PDF is corrupted or could not be parsed.", { cause: error });
  } finally {
    try {
      await parser.destroy();
    } catch {
      // Preserve the extraction result or parsing error if parser cleanup fails.
    }
  }

  if (parsedText.total < 1) {
    throw new PdfExtractionError("INVALID_PDF", "The PDF does not contain any pages.");
  }

  const pageTextByNumber = new Map(parsedText.pages.map((page) => [page.num, page.text]));
  const pages: ExtractedPdfPage[] = Array.from({ length: parsedText.total }, (_unused, index) => ({
    pageNumber: index + 1,
    // Keep empty pages in the result so page numbering stays aligned with the source PDF.
    text: pageTextByNumber.get(index + 1) ?? "",
  }));

  if (!pages.some((page) => page.text.trim().length > 0)) {
    throw new PdfExtractionError("NO_EXTRACTABLE_TEXT", "The PDF contains no extractable text.");
  }

  return {
    text: parsedText.text,
    totalPages: parsedText.total,
    pages,
  };
}
