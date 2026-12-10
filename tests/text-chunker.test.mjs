import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chunkText, prepareTextForEmbedding } from '../src/main/services/text-chunker.service.ts'

test('returns a single normalized chunk for short text and none for blank notes', () => {
  assert.deepEqual(chunkText('  First\r\nSecond  ', 20, 3), [
    { text: 'First\nSecond', index: 0, startChar: 0, endChar: 12 }
  ])
  assert.deepEqual(chunkText('  \n\t', 10, 1), [])
  assert.equal(prepareTextForEmbedding('Note title', null), 'Note title')
})

test('does not append a duplicated tail after the final overlapped chunk', () => {
  const source = '0123456789'.repeat(2) + 'last'
  const chunks = chunkText(source, 10, 3)
  assert.deepEqual(chunks.map(({ startChar, endChar }) => [startChar, endChar]), [
    [0, 10], [7, 17], [14, 24]
  ])
})

test('keeps normalized spans within the configured maximum at paragraph boundaries', () => {
  const source = 'abcdefghij\n\n next paragraph ends. Last word.'
  const chunks = chunkText(source, 11, 2)
  assert.equal(chunks.at(-1).endChar, source.length)
  for (const [i, chunk] of chunks.entries()) {
    assert.equal(chunk.index, i)
    assert.ok(chunk.endChar - chunk.startChar <= 11)
    assert.equal(chunk.text, source.slice(chunk.startChar, chunk.endChar).trim())
    if (i > 0) assert.ok(chunk.startChar > chunks[i - 1].startChar)
  }
})

test('rejects invalid chunk sizes and overlap before processing', () => {
  for (const [max, overlap] of [[0, 0], [-1, 0], [10, -1], [10, 10], [10, 12], [3.5, 1], [10, 0.25]]) {
    assert.throws(() => chunkText('synthetic note', max, overlap), RangeError)
  }
})
