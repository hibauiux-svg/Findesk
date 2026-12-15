import LoadingStage, { OrgIcon, RoleIcon, TeamIcon } from '../components/LoadingStage'
import { useStore } from '../store'

const STAGES = ['Creating your workspace', 'Applying your role and permissions', 'Getting your dashboard ready']

export default function Preparing() {
  const { state } = useStore()
  // Members the user actually added on the Team step.
  const added = state.invites
  const n = added.length
  return (
    <LoadingStage
      title="Preparing your workspace"
      subtitle="Your data is encrypted while we set up your books."
      stages={STAGES}
      ariaLabel="Preparing your workspace"
      chips={[
        { label: 'Organization', value: state.org?.name || 'Your organization', icon: <OrgIcon /> },
        { label: 'Role', value: state.role || 'Business Owner', icon: <RoleIcon /> },
        { label: 'Team', value: n === 0 ? 'Just you for now' : `${n} Member${n === 1 ? '' : 's'}`, icon: <TeamIcon /> },
      ]}
    />
  )
}
