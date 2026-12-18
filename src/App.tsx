import { Navigate, Route, Routes } from 'react-router-dom'
import { AppPage, LoadingPage } from './app/screens'
import { InvitePage, OrganizationPage, RolePage, SignOutPage, SignUpPage, TeamPage } from './app/onboarding'
import Legal from './pages/Legal'
import { useStore } from './store'

function Home() {
  const { state } = useStore()
  if (state.user && state.org) return <Navigate to="/app/overview" replace />
  if (state.user && !state.role) return <Navigate to="/onboarding/role" replace />
  if (state.user) return <Navigate to="/onboarding/organization" replace />
  return <Navigate to="/signup" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/signup" element={<SignUpPage mode="signup" />} />
      <Route path="/signin" element={<SignUpPage mode="signin" />} />
      <Route path="/onboarding/role" element={<RolePage />} />
      <Route path="/onboarding/organization" element={<OrganizationPage />} />
      <Route path="/onboarding/team" element={<TeamPage />} />
      <Route path="/invite/:token" element={<InvitePage />} />
      <Route path="/join" element={<Navigate to="/invite/demo" replace />} />
      <Route path="/preparing" element={<LoadingPage />} />
      <Route path="/joining" element={<LoadingPage />} />
      <Route path="/app" element={<Navigate to="/app/overview" replace />} />
      <Route path="/app/:slug" element={<AppPage />} />
      <Route path="/dashboard" element={<Navigate to="/app/overview" replace />} />
      <Route path="/signout" element={<SignOutPage />} />
      <Route path="/privacy" element={<Legal doc="privacy" />} />
      <Route path="/terms" element={<Legal doc="terms" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
