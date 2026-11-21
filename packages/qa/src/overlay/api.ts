import type { Comment, Flow } from "../types";

// The page may wrap fetch later; the overlay keeps the browser's own.
const nativeFetch = window.fetch.bind(window);

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await nativeFetch(`/__qa/${path}`, body === undefined ? { method } : { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(((await response.json().catch(() => ({}))) as { error?: string }).error ?? `The QA tool answered ${response.status}.`);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const api = {
  apps: () => call<{ app: string; round: number; apps: Record<string, string> }>("apps"),
  flows: async () => (await call<{ flows: Flow[] }>("flows")).flows,
  comments: () => call<Comment[]>("comments"),
  create: (input: unknown) => call<Comment>("comments", "POST", input),
  edit: (id: string, input: unknown) => call<Comment>(`comments/${encodeURIComponent(id)}`, "PATCH", input),
  remove: (id: string) => call<undefined>(`comments/${encodeURIComponent(id)}`, "DELETE"),
  marks: () => call<Record<string, boolean>>("marks"),
  mark: (flow: string, done: boolean) => call<Record<string, boolean>>(`marks/${encodeURIComponent(flow)}`, "PUT", { done }),
  image: (name: string) => `/__qa/images/${encodeURIComponent(name)}`,
};
