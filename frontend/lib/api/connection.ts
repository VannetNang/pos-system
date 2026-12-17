/** What the browser currently knows about reaching the server. */
export type ConnectionState = "ok" | "offline" | "unreachable";

let state: ConnectionState = "ok";
const listeners = new Set<() => void>();

export function reportConnection(next: ConnectionState): void {
  if (next === state) return;

  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeConnection(listener: () => void): () => void {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

export function getConnectionState(): ConnectionState {
  return state;
}
