import { Link } from 'react-router-dom'
import './legal.css'

type Doc = { title: string; intro: string; sections: [string, string[]][] }

const UPDATED = '7 December 2026'

const DOCS: Record<'privacy' | 'terms', Doc> = {
  privacy: {
    title: 'Privacy Policy',
    intro: 'This policy explains what information FinDesk collects, why we collect it, and the choices you have.',
    sections: [
      ['Information we collect', [
        'Account details: your name, email address and password (stored encrypted). If you sign in with Google, Facebook or Apple, we receive your name, email address and profile picture from that provider.',
        'Workspace details you enter: your organization’s name, business type, GSTIN, team members you invite and the role you choose.',
        'Accounting data you or your team add, such as invoices, bills, bank statements and journal entries.',
      ]],
      ['How we use it', [
        'To create and secure your account and let you sign in.',
        'To run FinDesk features such as bookkeeping, reconciliation, GST and TDS tracking, reports and team approvals.',
        'To send emails you need, such as sign-up confirmation and team invitations.',
        'We do not sell your personal information or use your accounting data for advertising.',
      ]],
      ['Sharing', [
        'Your data is visible only to people in your FinDesk workspace, based on the role they’ve been given.',
        'We use trusted service providers to host the app and store data (for example Supabase and Vercel). They process data only to provide their service to us.',
        'We may disclose information if required by law.',
      ]],
      ['Security and retention', [
        'Data is encrypted in transit and access is limited by role-based permissions.',
        'We keep your data while your account is active. You can ask us to delete your account and its data at any time.',
      ]],
      ['Your choices', [
        'You can view and update your profile and workspace details in Settings.',
        'You can disconnect Google, Facebook or Apple sign-in from your account at that provider’s settings.',
        'To request a copy or deletion of your data, contact us through Support in the app.',
      ]],
    ],
  },
  terms: {
    title: 'Terms of Service',
    intro: 'These terms apply when you create a FinDesk account or use FinDesk. By signing up you agree to them.',
    sections: [
      ['Your account', [
        'You must give accurate information when you sign up and keep your password secure.',
        'You are responsible for activity in your workspace, including the people you invite and the roles you give them.',
      ]],
      ['Using FinDesk', [
        'FinDesk helps you record, review and report on accounting data. You are responsible for the accuracy of the data you enter and for the returns you file.',
        'Suggestions from the FinDesk Agent are guidance, not professional tax or legal advice. Please review them before acting.',
        'Do not misuse the service, attempt to access other workspaces, or upload unlawful content.',
      ]],
      ['Your data', [
        'You own the data you put into FinDesk. You give us permission to store and process it only to provide the service.',
        'How we handle personal information is described in our Privacy Policy.',
      ]],
      ['Availability and changes', [
        'We work to keep FinDesk available but cannot promise it will always be uninterrupted or error-free.',
        'We may update these terms. If changes are significant, we’ll let you know in the app before they take effect.',
      ]],
      ['Ending your account', [
        'You can stop using FinDesk and ask us to delete your account at any time.',
        'We may suspend accounts that break these terms.',
      ]],
    ],
  },
}

export default function Legal({ doc }: { doc: 'privacy' | 'terms' }) {
  const d = DOCS[doc]
  return (
    <div className="legal">
      <header className="legal-top">
        <Link to="/" className="legal-logo" aria-label="FinDesk home">
          <svg viewBox="0 0 26 26" width="24" height="24" aria-hidden="true" fill="#1e4634"><path d="M8.88372 1.625H24.9171L23.1837 7.58333H7.15039L8.88372 1.625Z" /><path d="M6.71621 1.625H12.3495L6.49954 24.375H0.866211L6.71621 1.625Z" /><path d="M5.41706 10.4004H19.7171L18.0921 16.0337H3.90039L5.41706 10.4004Z" /></svg>
          FinDesk
        </Link>
        <nav>
          <Link to="/privacy" className={doc === 'privacy' ? 'on' : ''}>Privacy</Link>
          <Link to="/terms" className={doc === 'terms' ? 'on' : ''}>Terms</Link>
          <Link to="/signup" className="legal-cta">Create account</Link>
        </nav>
      </header>
      <main className="legal-body">
        <h1>{d.title}</h1>
        <p className="legal-updated">Last updated {UPDATED}</p>
        <p className="legal-intro">{d.intro}</p>
        {d.sections.map(([h, items]) => (
          <section key={h}>
            <h2>{h}</h2>
            <ul>
              {items.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
