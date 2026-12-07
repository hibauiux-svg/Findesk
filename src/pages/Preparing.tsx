import LoadingStage, { OrgIcon, RoleIcon, TeamIcon } from '../components/LoadingStage'
import { useStore } from '../store'

const STAGES = ['Creating your workspace', 'Setting up your ledgers', 'Applying your role and permissions', 'Getting your dashboard ready']

export default function Preparing() {
  const { state } = useStore()
  const people = state.invites.length + 1
  return (
    <LoadingStage
      title="Preparing your workspace"
      subtitle="Your data is encrypted while we set up your books."
      stages={STAGES}
      ariaLabel="Preparing your workspace"
      chips={[
        { label: 'Organization', value: state.org?.name || 'Your organization', icon: <OrgIcon /> },
        { label: 'Role', value: state.role || 'Business Owner', icon: <RoleIcon /> },
        { label: 'Team', value: people === 1 ? 'Just you for now' : `${people} Members`, icon: <TeamIcon /> },
      ]}
    />
  )
}
