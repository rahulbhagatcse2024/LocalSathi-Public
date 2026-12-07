import { useEffect, useState } from 'react';

export async function api(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method, signal, headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'serverError');
    error.status = response.status;
    error.fields = Array.isArray(data.fields) ? data.fields : [];
    throw error;
  }
  return data;
}

export function useResource(path) {
  const [result, setResult] = useState({ path, pending: Boolean(path), data: null, error: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    const request = new AbortController();
    api(path, { signal: request.signal })
      .then((data) => setResult({ path, data, pending: false, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setResult({ path, data: null, pending: false, error });
      });
    return () => request.abort();
  }, [path, version]);
  return {
    ...(result.path === path ? result : { pending: Boolean(path), data: null, error: null }),
    reload: () => setVersion((value) => value + 1),
  };
}
