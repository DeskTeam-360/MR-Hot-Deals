/**
 * Soft-deleted stores keep their data (history, ledger) but are hidden from every
 * list and picker. There is deliberately no restore button: set `status` back to
 * "suspended" or "approved" and remove `deletedAt` in the Firestore console.
 */
export const isDeleted = (s?: object | null) => (s as { status?: string } | null | undefined)?.status === "deleted";
export const notDeleted = <T extends object>(list: T[]) => list.filter((s) => !isDeleted(s));

/** What people see: only "approved" stores are in the app, everything else is unpublished. */
export const visibility = (status?: string) => (status === "approved" ? "Published" : "Unpublished");
