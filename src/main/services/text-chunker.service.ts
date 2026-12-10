/**
 * Text Chunker Service
 * Splits long text documents into overlapping chunks for embedding generation.
 * Uses a recursive character text splitter that respects paragraph and sentence boundaries.
 */

export interface TextChunk {
  text: string
  index: number
  startChar: number
  endChar: number
}

const DEFAULT_MAX_CHARS = 1500 // ~512 tokens for MiniLM
const DEFAULT_OVERLAP_CHARS = 200 // ~64 tokens overlap

/**
 * Splits text into overlapping chunks, respecting paragraph and sentence boundaries.
 */
export function chunkText(
  text: string,
  maxChars: number = DEFAULT_MAX_CHARS,
  overlapChars: number = DEFAULT_OVERLAP_CHARS
): TextChunk[] {
  if (!Number.isInteger(maxChars) || maxChars < 1) {
    throw new RangeError('maxChars must be a positive integer')
  }
  if (!Number.isInteger(overlapChars) || overlapChars < 0 || overlapChars >= maxChars) {
    throw new RangeError('overlapChars must be an integer from 0 to maxChars - 1')
  }
  if (!text || text.trim().length === 0) return []

  const cleaned = text.replace(/\r\n/g, '\n').trim()

  // If text fits in one chunk, return as-is
  if (cleaned.length <= maxChars) {
    return [{ text: cleaned, index: 0, startChar: 0, endChar: cleaned.length }]
  }

  const chunks: TextChunk[] = []
  let currentPos = 0
  let chunkIndex = 0

  while (currentPos < cleaned.length) {
    let endPos = Math.min(currentPos + maxChars, cleaned.length)

    // If we haven't reached the end, try to find a good break point
    if (endPos < cleaned.length) {
      // Priority 1: Break at paragraph boundary (\n\n)
      const paragraphBreak = cleaned.lastIndexOf('\n\n', endPos - 2)
      if (paragraphBreak > currentPos + maxChars * 0.3) {
        endPos = paragraphBreak + 2 // Include the newlines
      } else {
        // Priority 2: Break at sentence boundary (. ! ?)
        const sentenceEnds = [...cleaned.slice(currentPos, endPos).matchAll(/[.!?]\s+(?=[A-Z])/g)]
        const lastSentence = sentenceEnds.at(-1)
        if (lastSentence && lastSentence.index > maxChars * 0.3) {
          endPos = currentPos + lastSentence.index + lastSentence[0].length
        } else {
          // Priority 3: Break at newline
          const newlineBreak = cleaned.lastIndexOf('\n', endPos - 1)
          if (newlineBreak > currentPos + maxChars * 0.3) {
            endPos = newlineBreak + 1
          } else {
            // Priority 4: Break at word boundary (space)
            const spaceBreak = cleaned.lastIndexOf(' ', endPos - 1)
            if (spaceBreak > currentPos + maxChars * 0.3) {
              endPos = spaceBreak + 1
            }
          }
        }
      }
    }

    const chunkText = cleaned.substring(currentPos, endPos).trim()
    if (chunkText.length > 0) {
      chunks.push({
        text: chunkText,
        index: chunkIndex,
        startChar: currentPos,
        endChar: endPos
      })
      chunkIndex++
    }

    // The final chunk already covers the end; overlapping it produces a duplicate tail.
    if (endPos === cleaned.length) break

    // A preferred boundary can make a chunk shorter than the overlap.
    // In that case continue at its end instead of revisiting the same span.
    const nextPos = endPos - overlapChars
    currentPos = nextPos > currentPos ? nextPos : endPos
  }

  return chunks
}

/**
 * Extracts plain text from a content item (title + body) for embedding.
 */
export function prepareTextForEmbedding(title: string, content: string | null): string {
  const parts: string[] = []
  if (title) parts.push(title)
  if (content) parts.push(content)
  return parts.join('\n\n')
}
