// Gọi API cùng domain (/api/*), không cần CORS (06). Kiểu dữ liệu lấy từ @trainaway/contract.

import type { ErrorCode, SourceName } from '@trainaway/contract';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface ApiError {
  code: ErrorCode;
  source: SourceName | null;
}

export type ApiState<T> =
  | { status: 'loading'; data: T | null }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ApiError; data: null };

export async function fetchApi<T>(path: string, params: Record<string, string | undefined>): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') qs.set(k, v);
  let res: Response;
  try {
    res = await fetch(`/api/${path}?${qs}`);
  } catch {
    throw { code: 'network', source: null } satisfies ApiError;
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const code: ErrorCode = ['quota', 'network', 'config', 'unknown'].includes(body?.error) ? body.error : 'unknown';
    throw { code, source: body?.source ?? null } satisfies ApiError;
  }
  return body as T;
}

/** Tải dữ liệu một khối; mỗi khối độc lập nên lỗi khối này không ảnh hưởng khối khác (05). */
export function useApi<T>(path: string, params: Record<string, string | undefined> | null) {
  const [state, setState] = useState<ApiState<T>>({ status: 'loading', data: null });
  const [nonce, setNonce] = useState(0);
  const key = params ? JSON.stringify(params) : null;
  const seq = useRef(0);

  useEffect(() => {
    if (!key) return;
    const id = ++seq.current;
    setState({ status: 'loading', data: null });
    fetchApi<T>(path, JSON.parse(key)).then(
      (data) => id === seq.current && setState({ status: 'ok', data }),
      (error: ApiError) => id === seq.current && setState({ status: 'error', error, data: null }),
    );
  }, [path, key, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { state, reload };
}
