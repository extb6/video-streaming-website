import Link from 'next/link'

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return <main className="legal-page">
    <Link href="/" className="back-link">Back to cursory.click</Link>
    <header className="legal-page-heading">
      <span className="section-kicker">CURSORY / POLICIES</span>
      <h1>{title}</h1>
      <p>Last updated {updated}</p>
    </header>
    <div className="legal-page-content">{children}</div>
  </main>
}
