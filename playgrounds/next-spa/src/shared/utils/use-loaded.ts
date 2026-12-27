'use client';

import {useEffect, useState} from "react";

type Loaded<T> = {key: string; value?: T; error?: unknown};

/** What `load` gives for `key`, read again when `key` changes. The previous answer stays until the next one is there. */
export function useLoaded<T>(key: string, load: () => Promise<T>): Loaded<T> | undefined {
  const [loaded, setLoaded] = useState<Loaded<T>>();

  useEffect(() => {
    let current = true; // An answer that arrives after `key` changed is of a page the visitor has left.
    load().then(
      value => current && setLoaded({key, value}),
      error => current && setLoaded({key, error}),
    );
    return () => {
      current = false;
    };
    // `load` is a new function on every render, and reads nothing but what `key` names.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return loaded;
}
