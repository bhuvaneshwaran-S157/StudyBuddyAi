import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'
import Spinner from './components/Spinner'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import SubjectsPage from './pages/SubjectsPage'
import SubjectWorkspace from './pages/SubjectWorkspace'

function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-2 p-8 text-center text-slate-600">
      <h1 className="text-2xl font-semibold text-slate-900">404</h1>
      <p>That page doesn&apos;t exist.</p>
    </div>
  )
}

function HomeRedirect() {
  const { token } = useAuth()
  return <Navigate to={token ? '/subjects' : '/login'} replace />
}

// Old sibling routes from before subjects were consolidated into one
// workspace - kept as redirects so existing bookmarks and links still work.
function ChatPathRedirect() {
  const { id } = useParams()
  return <Navigate to={`/subjects/${id}`} replace />
}

function NotesPathRedirect() {
  const { id } = useParams()
  return <Navigate to={`/subjects/${id}?panel=notes`} replace />
}

function AppRoutes() {
  const { loading } = useAuth()

  // Wait for the localStorage rehydration in AuthContext to finish before
  // deciding where to route - otherwise a logged-in user briefly looks
  // logged-out on refresh and gets bounced to /login.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" className="text-indigo-600" />
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/subjects" element={<SubjectsPage />} />
        <Route path="/subjects/:id" element={<SubjectWorkspace />} />
        <Route path="/subjects/:id/chat" element={<ChatPathRedirect />} />
        <Route path="/subjects/:id/notes" element={<NotesPathRedirect />} />
      </Route>

      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
