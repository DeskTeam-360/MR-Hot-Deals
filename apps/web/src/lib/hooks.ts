"use client";

import {
  collection, doc, onSnapshot, query, type DocumentData, type QueryConstraint,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { fb } from "./firebase";

export type WithId<T = DocumentData> = T & { id: string };

/**
 * Live collection query. Pass `null` as path to skip (e.g. while storeId loads).
 * `deps` must change whenever constraints change.
 */
export function useCollection<T = DocumentData>(
  path: string | null,
  constraints: QueryConstraint[] = [],
  deps: unknown[] = [],
) {
  const [data, setData] = useState<WithId<T>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    setLoading(true);
    return onSnapshot(
      query(collection(fb().db, path), ...constraints),
      (snap) => {
        setData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) })));
        setLoading(false);
      },
      (e) => {
        setError(e.message);
        setLoading(false);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  return { data, loading, error };
}

export function useDoc<T = DocumentData>(path: string | null) {
  const [data, setData] = useState<WithId<T> | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!path) return;
    return onSnapshot(doc(fb().db, path), (snap) => {
      setData(snap.exists() ? { id: snap.id, ...(snap.data() as T) } : null);
      setLoading(false);
    });
  }, [path]);
  return { data, loading };
}
