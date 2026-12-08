import { hasHours, type OpeningHours } from "./hours";

export type ChecklistItem = { key: string; label: string; done: boolean; required: boolean };

/** Merchant onboarding. All required items must pass before publishing is enabled. */
export function onboardingChecklist(
  store: { logoUrl?: string | null; categoryIds?: string[]; ownerUid?: string; phone?: string | null; coverImages?: string[] },
  locations: { lat: number; lng: number; needsCoordinates?: boolean; openingHours?: OpeningHours }[],
): ChecklistItem[] {
  const placed = locations.filter((l) => !l.needsCoordinates && !(l.lat === 0 && l.lng === 0));
  return [
    { key: "owner", label: "Owner account created", done: !!store.ownerUid, required: true },
    { key: "logo", label: "Logo uploaded", done: !!store.logoUrl, required: true },
    { key: "category", label: "At least one category", done: !!store.categoryIds?.length, required: true },
    { key: "location", label: "Location with map coordinates", done: placed.length > 0, required: true },
    { key: "hours", label: "Opening hours set", done: locations.some((l) => hasHours(l.openingHours)), required: true },
    { key: "phone", label: "Phone number", done: !!store.phone, required: false },
    { key: "cover", label: "Cover photo", done: !!store.coverImages?.length, required: false },
  ];
}
export const isReady = (items: ChecklistItem[]) => items.every((i) => i.done || !i.required);
