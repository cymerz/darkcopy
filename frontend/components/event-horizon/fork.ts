// Only the two client components participating in a fork import this module.
// Keep the handoff in this tab's memory, never in a URL or Web Storage.
type Fork = { content: string; title: string; language: string };
let pending: Fork | undefined;
let timeout: ReturnType<typeof setTimeout> | undefined;

export function clearFork() {
  pending = undefined;
  clearTimeout(timeout);
}

export function stageFork(data: Fork) {
  if (typeof window === 'undefined') return;
  clearFork();
  pending = data;
  timeout = setTimeout(clearFork, 60000);
}

export function peekFork() { return pending; }
