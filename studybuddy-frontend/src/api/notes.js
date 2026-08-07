import client from './client'

export async function uploadNotes(subjectId, notes) {
  const response = await client.post(`/subjects/${subjectId}/notes`, { notes })
  return response.data
}

export async function listChunks(subjectId) {
  const response = await client.get(`/subjects/${subjectId}/notes`)
  return response.data
}

export async function reembed(subjectId) {
  const response = await client.post(`/subjects/${subjectId}/notes/reembed`)
  return response.data
}

export async function deleteChunk(chunkId) {
  await client.delete(`/notes/${chunkId}`)
}
