import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal';
export const metadata: Metadata = { title: 'Terms of Service', alternates: { canonical: '/terms' } };
export default function Terms() {
  return (
    <LegalPage title="Terms of Service" updated="2026-12-11">
      <p>These terms are a baseline that must be reviewed by legal counsel before public launch.</p>
      <h2>Use of the service</h2>
      <p>Magic Games is provided free of charge for personal, non-commercial entertainment. Do not attempt to disrupt the service, bypass security controls, automate abusive traffic, or manipulate play counts or ratings.</p>
      <h2>Accounts</h2>
      <p>You are responsible for keeping your password secure. We may suspend accounts used for abuse.</p>
      <h2>Content</h2>
      <p>Games are owned by their respective copyright holders. Magic Games Originals are owned by Magic Games.</p>
      <h2>No real-money gambling</h2>
      <p>Magic Games does not offer real-money gambling.</p>
    </LegalPage>
  );
}
