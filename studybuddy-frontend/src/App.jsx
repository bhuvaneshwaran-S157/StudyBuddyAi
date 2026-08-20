import { BrowserRouter, Link, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'
import Spinner from './components/Spinner'
import Logo from './components/Logo'
import { ArrowLeftIcon } from './components/Icons'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import SubjectsPage from './pages/SubjectsPage'
import SubjectWorkspace from './pages/SubjectWorkspace'

function NotFoundPage() {
  return (
    <div className="aurora flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo size="lg" />
      <div>
        <p className="text-6xl font-semibold tracking-tight text-gradient">404</p>
        <p className="mt-2 text-sm text-muted">That page doesn&apos;t exist.</p>
      </div>
      <Link
        to="/"
        className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-brand-fg transition-colors hover:bg-brand-hover"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Take me home
      </Link>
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
      <div className="flex min-h-dvh items-center justify-center bg-canvas">
        <Spinner size="lg" className="text-brand" />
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
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}
