"use client";

import jsQR from "jsqr";
import { useEffect, useRef, useState } from "react";
import type { LocationDoc } from "@/components/LocationsManager";
import { Button, Card, ErrorText, Field, Input, Notice, PageTitle, Select, useAction } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";

type Preview = { redeemId: string; couponTitle: string; conditions: string[]; userName: string | null; memberPlan?: string | null };
type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Backup redeem screen for when the merchant app is unavailable: 6-digit code, or camera where supported. */
export default function WebScanPage() {
  const { storeId } = useAuth();
  const { data: locations } = useCollection<LocationDoc>(storeId ? `${Col.stores}/${storeId}/${Col.locations}` : null, [], [storeId]);
  const [picked, setPicked] = useState("");
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [done, setDone] = useState(false);
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const { busy, error, run, setError } = useAction();
  const locationId = picked || locations[0]?.id || "";
  const canScan = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

  const verify = (data: { token?: string; code?: string }) => run(async () => {
    setDone(false);
    setPreview(await call<Preview>("verifyRedeem", { ...data, locationId }));
  });

  useEffect(() => {
    if (!camera) return;
    let stop = false, stream: MediaStream | undefined;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stop || !video.current) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        // Native detector where the browser has one; jsQR on a canvas everywhere else.
        const D = (window as unknown as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector;
        const detector = D ? new D({ formats: ["qr_code"] }) : null;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        while (!stop) {
          const v = video.current!;
          let value: string | undefined;
          if (detector) {
            value = (await detector.detect(v).catch(() => []))[0]?.rawValue;
          } else if (ctx && v.videoWidth) {
            canvas.width = v.videoWidth; canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            value = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data;
          }
          if (value) { setCamera(false); verify({ token: value }); break; }
          await new Promise((r) => setTimeout(r, 300));
        }
      } catch (e) { setError((e as Error).message); setCamera(false); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [camera]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PageTitle description="Backup option: type the customer's 6-digit code or scan their QR with this device's camera.">Redeem a coupon</PageTitle>
      <Card>
        <div className="grid md:grid-cols-2 gap-5">
          <Field label="Your location">
            <Select value={locationId} onChange={(e) => { setPicked(e.target.value); setPreview(null); }}>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.label ?? l.address}, {l.city}</option>)}
            </Select>
          </Field>
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); verify({ code }); }}>
            <Field label="Customer's 6-digit code"><Input inputMode="numeric" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></Field>
            <Button disabled={busy || !locationId}>Verify</Button>
          </form>
        </div>
        {canScan && <div className="mt-4"><Button variant="secondary" disabled={!locationId} onClick={() => setCamera((c) => !c)}>{camera ? "Stop camera" : "Scan QR with camera"}</Button></div>}
        {camera && <video ref={video} muted playsInline className="mt-3 w-full max-w-sm rounded-lg bg-black" />}
        <div className="mt-3"><ErrorText>{error}</ErrorText></div>
      </Card>
      {done && <Notice tone="green">Redeemed successfully.</Notice>}
      {preview && (
        <Card title={preview.couponTitle} description={`Customer: ${preview.userName ?? "—"}`}>
          {preview.memberPlan && <p className="mb-3 inline-block rounded-full bg-green-50 px-3 py-1 text-sm font-semibold text-green-700">Member \u00b7 {preview.memberPlan}</p>}
          <p className="mb-2 text-sm font-medium">Check these conditions before confirming:</p>
          <ul className="mb-4 list-disc pl-5 text-sm text-zinc-700">{preview.conditions.map((c) => <li key={c}>{c}</li>)}</ul>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => run(async () => {
              await call("confirmRedeem", { redeemId: preview.redeemId, locationId });
              setPreview(null); setCode(""); setDone(true);
            })}>Confirm redemption</Button>
            <Button variant="secondary" onClick={() => setPreview(null)}>Cancel</Button>
          </div>
        </Card>
      )}
    </>
  );
}
