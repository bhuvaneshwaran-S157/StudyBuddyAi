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
      <div className="flex h-screen overflow-hidden bg-slate-50">
        <Sidebar mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <Outlet context={{ openMobileSidebar: () => setMobileSidebarOpen(true) }} />
        </div>
      </div>
    </SubjectsProvider>
  )
}
