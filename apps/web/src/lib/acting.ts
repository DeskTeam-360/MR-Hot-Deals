/** Store an admin is currently managing in the merchant portal (per browser tab). */
const KEY = "mhd.actingStore";

export function getActingStore(): string | null {
  try { return sessionStorage.getItem(KEY) || null; } catch { return null; }
}

export function setActingStore(id: string) {
  try {
    if (id) sessionStorage.setItem(KEY, id);
    else sessionStorage.removeItem(KEY);
  } catch { /* storage blocked: the picker simply asks again */ }
}
