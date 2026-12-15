import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Privacy Policy' }

export default function PrivacyPage() {
  return <LegalPage title="Privacy policy" updated="December 15, 2026">
    <section><h2>Information this service uses</h2><p>cursory.click uses information needed to operate your account and the video service, such as account details, videos and comments you submit, and activity needed for features you use (for example, watch history and reactions). The service may also process basic technical information needed to protect and maintain the site.</p></section>
    <section><h2>How information is used</h2><p>Information is used to provide sign-in, playback, account and subscription features, creator and moderation tools, and to maintain service security. The service operator should use this section to clearly disclose any sale or sharing of personal information, including for advertising, before launch.</p></section>
    <section><h2>Service providers and retention</h2><p>Hosting, storage, database, authentication, and payment providers may process information on the service&apos;s behalf when those features are enabled. Information is retained while needed to provide the service, meet operational or legal obligations, or resolve disputes; retention periods depend on the feature and applicable requirements.</p></section>
    <section><h2>Your choices</h2><p>You can manage account information and available activity controls from your account settings. You may request help with access, correction, or deletion using the support contact shown on the site. Some records may need to be retained where required for security, legal, or financial purposes.</p></section>
    <section><h2>Cookies and security</h2><p>Essential browser storage may be used for sign-in and security. No online service can guarantee absolute security, but access to service data should be limited to legitimate operational needs.</p></section>
    <section><h2>Policy updates</h2><p>This policy should be reviewed and customized by the service operator to reflect the actual providers, retention periods, contact details, and legal requirements for the regions where cursory.click is offered. Material updates will be reflected on this page with a revised date.</p></section>
  </LegalPage>
}
