// The three-way "is this subject ready to ask questions about" classification
// used by the sidebar dot, the workspace header pill, and the subjects grid.
// Kept in one place so the three surfaces can't quietly drift out of sync on
// what counts as ready vs. partly embedded vs. empty.
export function getReadinessStatus({ chunkCount, embeddedCount }) {
  if (chunkCount === 0) {
    return 'empty'
  }
  if (embeddedCount === chunkCount) {
    return 'ready'
  }
  return 'partial'
}
