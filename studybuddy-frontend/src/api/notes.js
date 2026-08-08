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

export async function extractFromFile(subjectId, file) {
  const formData = new FormData()
  formData.append('file', file)

  // Axios auto-detects a FormData body and lets the browser set the
  // multipart Content-Type (with the boundary) itself - setting it manually
  // here would strip that boundary and make the upload fail silently on the
  // Python side. A large PDF can take a while to extract, so this call gets
  // its own longer timeout instead of the client default.
  const response = await client.post(`/subjects/${subjectId}/notes/extract`, formData, {
    timeout: 60_000,
  })
  return response.data
}
