import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { SubjectsProvider } from '../context/SubjectsContext'
import Sidebar from './Sidebar'

// The shell for every authenticated page: sidebar on the left, whatever
// route matched on the right. SubjectsProvider lives here (not higher up in
// App.jsx) so it mounts once for the whole authenticated session and never
// touches the login/signup pages.
export default function AppLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  return (
    <SubjectsProvider>
      {/* h-dvh rather than h-screen: on mobile browsers h-screen ignores the
          address bar and pushes the chat composer off the bottom of the page. */}
      <div className="flex h-dvh overflow-hidden bg-canvas">
        <Sidebar mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)} />
        {/* Scrolling belongs to each page, not to this shell - the chat needs a
            fixed composer with only the message list scrolling behind it. */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Outlet context={{ openMobileSidebar: () => setMobileSidebarOpen(true) }} />
        </main>
      </div>
    </SubjectsProvider>
  )
}
