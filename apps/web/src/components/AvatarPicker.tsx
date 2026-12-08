"use client";

import { updateProfile, type User } from "firebase/auth";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Avatar } from "./Avatar";
import { ErrorText, useAction } from "./ui";
import { fb } from "@/lib/firebase";

const SIZE = 256;

/** Centre-crops to a small square so avatars stay light, whatever was picked. */
async function toSquare(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => { throw new Error("That file is not a readable image."); });
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // transparent PNGs would otherwise turn black in JPEG
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process the image."))), "image/jpeg", 0.9));
}

export function AvatarPicker({ user }: { user: User }) {
  const { busy, error, run } = useAction();

  const save = (photoURL: string) => async () => {
    await updateProfile(user, { photoURL });
    await user.getIdToken(true); // refreshes the sidebar
  };
  const upload = (file?: File) => {
    if (!file) return;
    run(async () => {
      const target = ref(fb().storage, `public/avatars/${user.uid}/avatar.jpg`);
      await uploadBytes(target, await toSquare(file), { contentType: "image/jpeg" });
      await save(await getDownloadURL(target))();
    });
  };

  return (
    <div className="flex items-center gap-4">
      <Avatar url={user.photoURL} name={user.displayName || user.email} className="h-20 w-20 text-2xl" />
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="cursor-pointer rounded-lg bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-100">
            {busy ? "Uploading…" : user.photoURL ? "Change photo" : "Upload photo"}
            <input type="file" accept="image/*" className="sr-only" disabled={busy}
              onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {user.photoURL && (
            // An empty string clears the photo.
            <button type="button" disabled={busy} className="text-sm text-zinc-500 hover:text-red-600" onClick={() => run(save(""))}>Remove</button>
          )}
        </div>
        <p className="mt-1 text-xs text-zinc-500">Any photo works; it is cropped to a square automatically.</p>
        <ErrorText>{error}</ErrorText>
      </div>
    </div>
  );
}
