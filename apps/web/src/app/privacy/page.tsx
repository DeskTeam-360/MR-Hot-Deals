import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 19, 2026">
      <p>
        This policy explains what information the Mr. Hot Deals app, the MHD Merchant app and this website collect, why,
        and the choices you have.
      </p>

      <h2>Information we collect</h2>
      <ul>
        <li><b>Account details:</b> your name, email address and, if you add them, phone number and profile photo.</li>
        <li><b>Location:</b> your device location, only while you use the app and only if you allow it, to show deals near you. We do not track you in the background.</li>
        <li><b>Purchases and wallet:</b> the deals and memberships you buy, redeem or refund, and when.</li>
        <li><b>Payments:</b> card payments are handled by Stripe. We never see or store your full card number.</li>
        <li><b>Activity:</b> which deals and stores you view, your reviews, and basic diagnostics that help us fix crashes.</li>
        <li><b>Notifications:</b> a device token so we can send you push notifications you can turn off at any time.</li>
        <li><b>Merchants:</b> business, store and staff details entered in the merchant portal or app.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To run your account, sell and redeem deals, and process refunds and memberships.</li>
        <li>To show relevant and nearby deals.</li>
        <li>To give merchants totals about views, sales and redemptions of their own deals.</li>
        <li>To prevent fraud and abuse, and to meet legal and tax obligations.</li>
      </ul>
      <p>We do not sell your personal information and we do not use it for third‑party advertising.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><b>Merchants</b> see your name when you redeem one of their deals, and the reviews you leave for them.</li>
        <li><b>Service providers</b> that run the service for us: Google Firebase (hosting, database, sign‑in, notifications) and Stripe (payments).</li>
        <li><b>Authorities</b> when the law requires it.</li>
      </ul>

      <h2>Security and retention</h2>
      <p>
        Data is sent over encrypted connections and stored with Google Cloud. We keep your information while your account is
        open. Records of completed purchases may be kept longer where accounting or tax law requires it.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>Edit your profile in the app at any time.</li>
        <li>Turn off location or notifications in your phone settings.</li>
        <li>Delete your account in the app (Profile → Delete account) or on the <Link href="/delete-account">Delete account</Link> page.</li>
      </ul>

      <h2>Children</h2>
      <p>The service is not meant for children under 13, and we do not knowingly collect their information.</p>

      <h2>Changes</h2>
      <p>If we change this policy we will update the date above and, for important changes, tell you in the app.</p>

      <h2>Contact</h2>
      <p>Questions? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </LegalPage>
  );
}
