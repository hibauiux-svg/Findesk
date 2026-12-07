import { useLocation } from 'react-router-dom'
import LoadingStage, { OrgIcon, RoleIcon, TeamIcon } from '../components/LoadingStage'
import { useStore } from '../store'

/* Loading screen for people who join through an invite link (accountants etc.).
   Same design as the manager's "Preparing your workspace"; only the text changes. */
export default function Joining() {
  const loc = useLocation()
  const { state } = useStore()
  const info = (loc.state ?? {}) as { org?: string; role?: string; inviter?: string }
  const org = info.org || state.org?.name || 'your team'
  const orgShort = org.replace(/\s+(pvt\.?\s*)?(ltd\.?|limited|llp)$/i, '').trim()
  const role = info.role || state.role || 'Accountant'

  return (
    <LoadingStage
      title={`Joining ${orgShort}`}
      subtitle={`Your account is secure while we set up your ${role} workspace.`}
      stages={['Verifying your invitation', `Adding you to ${orgShort}`, `Applying your ${role} permissions`, 'Loading your clients and tasks']}
      ariaLabel={`Joining ${orgShort}`}
      chips={[
        { label: 'Organization', value: org, icon: <OrgIcon /> },
        { label: 'Role', value: role, icon: <RoleIcon /> },
        { label: 'Invited by', value: info.inviter || 'Your manager', icon: <TeamIcon /> },
      ]}
    />
  )
}
