import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal';
export const metadata: Metadata = { title: 'Privacy Policy', alternates: { canonical: '/privacy' } };
export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="2026-12-25">
      <p>This policy explains what Magic Games stores and why. It must be reviewed by qualified counsel for each target market (GDPR, UK GDPR, CCPA/CPRA, COPPA) before public launch.</p>
      <h2>Without an account</h2>
      <ul>
        <li>Your favorites, recently played list, theme and language are stored only in your browser (local storage / a language cookie).</li>
        <li>A random device identifier is stored in your browser and sent when a game starts, so we can count a play once per 30 minutes per device. It is not linked to your identity.</li>
        <li>While a page is open it tells our server about once a minute that it is open and which game is being played, so we can count how many people are online. It uses a random number that changes on every page load and is never stored; we keep only hourly totals.</li>
        <li>Game progress and best scores are stored by each game in your browser, on the separate game domain.</li>
      </ul>
      <h2>With an account</h2>
      <ul>
        <li>Email, display name, a salted Argon2id password hash, favorites, play history, ratings and session records.</li>
        <li>If you sign in with Google, Facebook, X or Zalo: your account ID at that service, your name and, from Google and Facebook only, your email address. We use them only to create your account and sign you in. We never receive your password there, never post for you, and do not keep the access token.</li>
        <li>A strictly necessary, HttpOnly session cookie keeps you signed in.</li>
      </ul>
      <h2>Search</h2>
      <p>Search terms are stored only as daily aggregated counts per query, without user or device identifiers.</p>
      <h2>Advertising and analytics</h2>
      <p>No advertising or third-party analytics is active in this version. If added, consent will be requested where required, and no personalized advertising will be shown to users who have not consented or who may be children.</p>
      <h2>Your rights</h2>
      <p>Signed-in users can download their data and permanently delete their account from the Account page at any time.</p>
      <h2>Children</h2>
      <p>Magic Games does not knowingly collect personal information from children under 13. Accounts are not intended for children under 13.</p>
    </LegalPage>
  );
}
