import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import * as subjectsApi from '../api/subjects'

const SubjectsContext = createContext(null)

export function SubjectsProvider({ children }) {
  const [subjects, setSubjects] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // `loading` only ever reflects the very first fetch. Later calls (after
  // creating/deleting a subject, uploading notes, etc.) swap `subjects` in
  // place once they resolve, so the sidebar never flashes a spinner over a
  // list it's already showing.
  const refreshSubjects = useCallback(() => {
    setError('')
    return subjectsApi
      .listSubjects()
      .then((data) => setSubjects(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refreshSubjects()
  }, [refreshSubjects])

  async function createSubject(name) {
    await subjectsApi.createSubject(name)
    await refreshSubjects()
  }

  async function deleteSubject(id) {
    await subjectsApi.deleteSubject(id)
    await refreshSubjects()
  }

  return (
    <SubjectsContext.Provider value={{ subjects, loading, error, refreshSubjects, createSubject, deleteSubject }}>
      {children}
    </SubjectsContext.Provider>
  )
}

export function useSubjects() {
  const context = useContext(SubjectsContext)
  if (!context) {
    throw new Error('useSubjects must be used within a SubjectsProvider')
  }
  return context
}
