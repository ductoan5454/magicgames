import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal';
export const metadata: Metadata = { title: 'Copyright & Takedown Policy', alternates: { canonical: '/copyright' } };
export default function Copyright() {
  return (
    <LegalPage title="Copyright & Takedown Policy" updated="2026-12-11">
      <p>Magic Games publishes only games it owns or has verified rights to distribute. Each game record stores its license, copyright owner and proof of permission.</p>
      <h2>Reporting infringement</h2>
      <p>Use “Report a problem → Copyright concern” on any game page, or contact us with: the game URL, the work you own, your contact details, and a statement that you are authorized to act for the rights holder.</p>
      <p>Reported games can be suspended immediately (kill switch) while the claim is reviewed.</p>
    </LegalPage>
  );
}
