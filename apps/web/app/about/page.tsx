import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal';
export const metadata: Metadata = { title: { absolute: 'About Magic Games' }, description: 'Who makes Magic Games, where the games come from and how they run safely in your browser.', alternates: { canonical: '/about' } };
export default function About() {
  return (
    <LegalPage title="About Magic Games" updated="2026-12-11">
      <p>Magic Games is a free online gaming platform: open a game page and play instantly in your browser, without downloads or an account.</p>
      <p>Every game listed here is either an original made by the Magic Games studio or a game we have verified rights to distribute. Play counts and ratings shown on the site are real numbers recorded on this platform.</p>
      <h2>Games run in isolation</h2>
      <p>Games run on a separate domain inside a sandboxed frame. They cannot read your Magic Games account, cookies or session.</p>
    </LegalPage>
  );
}
