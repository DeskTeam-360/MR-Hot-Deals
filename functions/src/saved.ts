/** Keep users' saved-deal lists free of deals that no longer exist (trashed or deleted). */
import { FieldValue } from "firebase-admin/firestore";
import { onDocumentDeleted } from "firebase-functions/v2/firestore";
import { Col } from "./collections";
import { db } from "./common";

export const unsaveDeletedDeal = onDocumentDeleted("coupons/{id}", async (e) => {
  const id = e.params.id;
  const users = await db.collection(Col.users).where("savedDealIds", "array-contains", id).get();
  for (let i = 0; i < users.docs.length; i += 400) {
    const batch = db.batch();
    users.docs.slice(i, i + 400).forEach((d) => batch.update(d.ref, { savedDealIds: FieldValue.arrayRemove(id) }));
    await batch.commit();
  }
});
