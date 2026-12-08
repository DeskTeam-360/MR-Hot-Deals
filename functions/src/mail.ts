/**
 * Transactional email. Documents written to `mail/{id}` use the format of the
 * Firebase "Trigger Email from Firestore" extension (firebase/firestore-send-email).
 * Install the extension with your SMTP provider and set its collection to `mail`;
 * until then messages simply queue up in Firestore.
 */
import { FieldValue } from "firebase-admin/firestore";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { Col } from "./collections";
import { db } from "./common";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function layout(heading: string, paragraphs: string[], button?: { label: string; url: string }) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#18181b">
  <h1 style="color:#dc1f3e;font-style:italic;font-size:22px">Mr. Hot Deals</h1>
  <h2 style="font-size:18px">${esc(heading)}</h2>
  ${paragraphs.map((p) => `<p style="line-height:1.5">${esc(p)}</p>`).join("")}
  ${button ? `<p><a href="${esc(button.url)}" style="background:#dc1f3e;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${esc(button.label)}</a></p>` : ""}
  </div>`;
}

export async function sendMail(to: string, subject: string, paragraphs: string[], button?: { label: string; url: string }) {
  if (!to) return;
  await db.collection(Col.mail).add({
    to: [to],
    message: { subject, html: layout(subject, paragraphs, button), text: [...paragraphs, button?.url ?? ""].join("\n\n") },
    createdAt: FieldValue.serverTimestamp(),
  });
}

async function ownerEmail(storeId: string): Promise<string> {
  const q = await db.collection(Col.merchantUsers).where("storeId", "==", storeId).where("role", "==", "owner").limit(1).get();
  return q.docs[0]?.data().email ?? "";
}

export const mailOnApplication = onDocumentCreated("merchantApplications/{id}", async (e) => {
  const a = e.data?.data();
  if (!a?.email || e.params.id.startsWith("demo-")) return;
  await sendMail(a.email, "We received your application", [
    `Hi ${a.contactName ?? ""}, thanks for applying to list ${a.businessName} on Mr. Hot Deals.`,
    "Our team will review it and get back to you by email.",
  ]);
});

export const mailOnApplicationRejected = onDocumentUpdated("merchantApplications/{id}", async (e) => {
  const before = e.data?.before.data(), a = e.data?.after.data();
  if (!a || a.status !== "rejected" || before?.status === "rejected") return;
  await sendMail(a.email, "About your application", [
    `Hi ${a.contactName ?? ""}, we could not approve ${a.businessName} at this time.`,
    `Reason: ${a.rejectReason ?? "-"}`,
  ]);
});

export async function mailCouponDecision(storeId: string, title: string, approved: boolean, reason: string | null) {
  await sendMail(await ownerEmail(storeId), approved ? "Your deal was approved" : "Your deal needs changes", [
    approved ? `"${title}" is approved and live in the app.` : `"${title}" was not approved.`,
    ...(approved ? [] : [`Reason: ${reason ?? "-"}`]),
  ]);
}
