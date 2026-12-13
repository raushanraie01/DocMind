export interface TextChunk {
  content: string;
  chunkIndex: number;
}

export interface ChunkTextOptions {
  chunkSize?: number;
  overlap?: number;
}

const DEFAULT_CHUNK_SIZE = 1000;
const DEFAULT_OVERLAP = 200;

function lastBoundaryEnd(pattern: RegExp, text: string, start: number, end: number): number | undefined {
  const window = text.slice(start, end);
  let boundaryEnd: number | undefined;

  for (const match of window.matchAll(pattern)) {
    const matchEnd = start + match.index + match[0].length;
    if (matchEnd > start) boundaryEnd = matchEnd;
  }

  return boundaryEnd;
}

/**
 * Split text into fixed-size character windows with a bounded overlap.
 * When a window ends mid-text, prefer paragraph, line, sentence, then word
 * boundaries in its latter half. The next window starts exactly `overlap`
 * characters before the previous end, so text is neither dropped nor
 * duplicated beyond the configured overlap.
 */
export function chunkText(text: string, options: ChunkTextOptions = {}): TextChunk[] {
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const overlap = options.overlap ?? DEFAULT_OVERLAP;

  if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new RangeError("chunkSize must be a positive integer.");
  }
  if (!Number.isInteger(overlap) || overlap < 0) {
    throw new RangeError("overlap must be a non-negative integer.");
  }
  if (overlap >= chunkSize) {
    throw new RangeError("overlap must be smaller than chunkSize.");
  }
  if (text.length === 0 || text.trim().length === 0) return [];

  const chunks: TextChunk[] = [];
  let start = 0;

  while (start < text.length) {
    const maximumEnd = Math.min(start + chunkSize, text.length);
    let end = maximumEnd;

    if (maximumEnd < text.length) {
      // Avoid choosing a very early boundary that would create a tiny chunk.
      const minimumEnd = start + Math.floor(chunkSize / 2);
      end =
        lastBoundaryEnd(/\r?\n\r?\n/g, text, minimumEnd, maximumEnd) ??
        lastBoundaryEnd(/\r\n|\r|\n/g, text, minimumEnd, maximumEnd) ??
        lastBoundaryEnd(/[.!?]["')\]]*[ \t]+/g, text, minimumEnd, maximumEnd) ??
        lastBoundaryEnd(/\s+/g, text, minimumEnd, maximumEnd) ??
        maximumEnd;
    }

    const content = text.slice(start, end);
    if (content.length > 0) {
      chunks.push({ content, chunkIndex: chunks.length });
    }

    if (end === text.length) break;

    // Boundary selection may shorten a window, but this keeps each iteration
    // moving forward while retaining the requested overlap whenever possible.
    start = Math.max(start + 1, end - overlap);
  }

  return chunks;
}
