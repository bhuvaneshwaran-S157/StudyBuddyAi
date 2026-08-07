import client from './client'

// The RAG loop (semantic search + LLM generation) can legitimately take
// several seconds, so this call gets a generous timeout instead of hanging
// on whatever default axios would otherwise apply.
export async function askQuestion(subjectId, question) {
  const response = await client.post(
    `/subjects/${subjectId}/ask`,
    { question },
    { timeout: 60_000 },
  )
  return response.data
}

export async function getHistory(subjectId) {
  const response = await client.get(`/subjects/${subjectId}/history`)
  return response.data
}

export async function clearHistory(subjectId) {
  await client.delete(`/subjects/${subjectId}/history`)
}
