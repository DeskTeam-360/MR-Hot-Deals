"use client";

import {
  collection, collectionGroup, doc, documentId, getDocs, limit, onSnapshot, query, where, type DocumentData, type QueryConstraint,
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
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    return onSnapshot(doc(fb().db, path), (snap) => {
      setData(snap.exists() ? { id: snap.id, ...(snap.data() as T) } : null);
      setError(null);
      setLoading(false);
    }, (e) => {
      setError(e.message);
      setLoading(false);
    });
  }, [path]);
  return { data, loading, error };
}

/** Live collection-group query, e.g. every `locations` subcollection. */
export function useCollectionGroup<T = DocumentData>(groupId: string | null) {
  const [data, setData] = useState<(WithId<T> & { parentId: string })[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!groupId) return;
    return onSnapshot(collectionGroup(fb().db, groupId), (snap) => {
      setData(snap.docs.map((d) => ({ id: d.id, parentId: d.ref.parent.parent?.id ?? "", ...(d.data() as T) })));
      setLoading(false);
    });
  }, [groupId]);
  return { data, loading };
}

/** Reads just the named documents of a collection, once (30 ids per query). */
export function useDocsById<T = DocumentData>(path: string, ids: string[]) {
  const key = [...new Set(ids)].sort().join("\n");
  const [docs, setDocs] = useState<WithId<T>[]>([]);
  useEffect(() => {
    let live = true;
    const all = key ? key.split("\n") : [];
    const chunks = Array.from({ length: Math.ceil(all.length / 30) }, (_, i) => all.slice(i * 30, i * 30 + 30));
    Promise.all(chunks.map((c) => getDocs(query(collection(fb().db, path), where(documentId(), "in", c)))))
      .then((snaps) => { if (live) setDocs(snaps.flatMap((s) => s.docs.map((d) => ({ id: d.id, ...(d.data() as T) })))); })
      .catch(console.warn);
    return () => { live = false; };
  }, [path, key]);
  return docs;
}

/** Live query with "load more" paging (grows the limit by pageSize). */
export function usePaged<T = DocumentData>(path: string | null, constraints: QueryConstraint[], deps: unknown[] = [], pageSize = 50) {
  const [pages, setPages] = useState(1);
  const size = pages * pageSize;
  const res = useCollection<T>(path, [...constraints, limit(size)], [...deps, size]);
  return { ...res, hasMore: res.data.length >= size, loadMore: () => setPages((p) => p + 1) };
}

/** Map of uid -> "name/email" for admin screens (merchant & user docs are the source). */
export function nameOf(list: { id: string; displayName?: string | null; email?: string | null }[], id?: string | null) {
  const x = list.find((m) => m.id === id);
  return x?.displayName || x?.email || (id ? `${id.slice(0, 8)}…` : "—");
}
