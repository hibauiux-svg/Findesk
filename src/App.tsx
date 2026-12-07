import { Navigate, Route, Routes } from 'react-router-dom'
import SignUp from './pages/SignUp'
import SignIn from './pages/SignIn'
import Role from './pages/Role'
import Organization from './pages/Organization'
import Team from './pages/Team'
import Invite from './pages/Invite'
import JoinTeam from './pages/JoinTeam'
import Preparing from './pages/Preparing'
import Joining from './pages/Joining'
import Dashboard from './pages/Dashboard'
import Legal from './pages/Legal'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/signup" replace />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/onboarding/role" element={<Role />} />
      <Route path="/onboarding/organization" element={<Organization />} />
      <Route path="/onboarding/team" element={<Team />} />
      <Route path="/join" element={<JoinTeam />} />
      <Route path="/invite/:token" element={<Invite />} />
      <Route path="/preparing" element={<Preparing />} />
      <Route path="/joining" element={<Joining />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/privacy" element={<Legal doc="privacy" />} />
      <Route path="/terms" element={<Legal doc="terms" />} />
      <Route path="*" element={<Navigate to="/signup" replace />} />
    </Routes>
  )
}
