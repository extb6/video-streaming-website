import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Terms of Use' }

export default function TermsPage() {
  return <LegalPage title="Terms of use" updated="December 15, 2026">
    <section><h2>Using cursory.click</h2><p>By using cursory.click, you agree to use the service lawfully and not to disrupt its operation, bypass access controls, or interfere with other users. You are responsible for activity performed through your account and for keeping your sign-in credentials secure.</p></section>
    <section><h2>Accounts and memberships</h2><p>Some features require an account or a paid membership. Current prices, billing periods, renewal terms, and cancellation options are presented with the relevant plan or checkout. Keep your account details accurate and contact support if you believe your account has been accessed without permission.</p></section>
    <section><h2>Videos and other content</h2><p>You retain rights you hold in content you submit. You give cursory.click permission to host, process, and display that content as needed to operate the service and according to your publishing settings. Do not upload content that you do not have the right to use, or content that violates applicable law or another person&apos;s rights.</p></section>
    <section><h2>Moderation and availability</h2><p>cursory.click may restrict or remove content or suspend accounts when reasonably needed to enforce these terms, protect users, or comply with law. Features may change or become temporarily unavailable as the service is maintained.</p></section>
    <section><h2>Third-party services</h2><p>Some features may rely on external hosting, storage, authentication, or payment providers. Their own terms may also apply when you use those services.</p></section>
    <section><h2>Operator review</h2><p>These terms are a general starting point, not legal advice. The service operator should customize them for the actual business, billing and refund practices, jurisdiction, contact details, and applicable consumer-protection requirements before launch.</p></section>
  </LegalPage>
}
