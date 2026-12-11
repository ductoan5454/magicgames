import type { ReactNode } from 'react';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  const contact = process.env.CONTACT_EMAIL;
  return (
    <article className="prose-mg mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold text-fg">{title}</h1>
      <p className="text-sm text-muted">Last updated: {updated}</p>
      {children}
      <h2>Contact</h2>
      <p>{contact ? <>Email: <a className="text-accent underline" href={`mailto:${contact}`}>{contact}</a></> : 'Contact details will be published here before public launch.'}</p>
    </article>
  );
}
