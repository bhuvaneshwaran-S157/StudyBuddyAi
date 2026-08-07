import client from './client'

export async function listSubjects() {
  const response = await client.get('/subjects')
  return response.data
}

export async function createSubject(name) {
  const response = await client.post('/subjects', { name })
  return response.data
}

export async function deleteSubject(id) {
  await client.delete(`/subjects/${id}`)
}
