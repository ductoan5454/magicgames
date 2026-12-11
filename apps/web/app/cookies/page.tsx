import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal';
export const metadata: Metadata = { title: 'Cookie Policy', alternates: { canonical: '/cookies' } };
export default function Cookies() {
  return (
    <LegalPage title="Cookie Policy" updated="2026-12-11">
      <ul>
        <li><strong>mg_session</strong> (strictly necessary, HttpOnly): keeps you signed in. Set only after you sign in.</li>
        <li><strong>mg_locale</strong> (preference): remembers the interface language you chose.</li>
        <li>Local storage keys starting with <code>mg:</code>: theme, favorites, history and a random device id for play counting.</li>
      </ul>
      <p>No advertising or third-party tracking cookies are used in this version.</p>
    </LegalPage>
  );
}
