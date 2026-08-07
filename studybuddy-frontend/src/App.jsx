import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Navbar from './components/Navbar'
import Spinner from './components/Spinner'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import SubjectsPage from './pages/SubjectsPage'
import NotesPage from './pages/NotesPage'

function ChatPlaceholder() {
  return <div className="p-8 text-center text-slate-600">Chat — coming in Phase 9</div>
}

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
    <>
      <Navbar />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route
          path="/subjects"
          element={
            <ProtectedRoute>
              <SubjectsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/subjects/:id/notes"
          element={
            <ProtectedRoute>
              <NotesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/subjects/:id/chat"
          element={
            <ProtectedRoute>
              <ChatPlaceholder />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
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
