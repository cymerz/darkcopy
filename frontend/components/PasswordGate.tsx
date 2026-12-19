'use client';

import { Workspace, Icon } from './event-horizon/Workspace';
import { Busy } from '@/components/LoadingSkeleton';

import { useEffect, useReducer, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { unlockPaste, unlockFile } from '@/lib/api';
import { APIError } from '@/lib/types';
import type { PasteViewResponse } from '@/lib/types';

export type GateStatus = 'idle' | 'loading' | 'error' | 'rate_limited';
export interface GateState {
  status: GateStatus;
  errorMessage: string | null;
  contentUnlocked: boolean;
}
export type GateEvent =
  | { type: 'SUBMIT' }
  | { type: 'SUCCESS' }
  | { type: 'UNAUTHORIZED' }
  | { type: 'RATE_LIMITED' }
  | { type: 'NOT_FOUND' }
  | { type: 'GONE' }
  | { type: 'ERROR'; message?: string }
  | { type: 'COOLDOWN_ELAPSED' };

export const MSG_WRONG_PASSWORD = 'Incorrect password';
export const MSG_RATE_LIMITED = 'Too many attempts. Please try again later.';
export const MSG_NOT_FOUND = 'Not found';
export const MSG_GONE = 'Expired';
export const MSG_GENERIC = 'An error occurred. Please try again.';
export const RATE_LIMIT_COOLDOWN_MS = 30000;
export const initialGateState: GateState = { status: 'idle', errorMessage: null, contentUnlocked: false };
export function isFormEnabled(status: GateStatus): boolean {
  return status === 'idle' || status === 'error';
}

export function nextState(current: GateState, event: GateEvent): GateState {
  switch (event.type) {
    case 'SUBMIT':
      if (!isFormEnabled(current.status)) return current;
      return { status: 'loading', errorMessage: null, contentUnlocked: false };
    case 'SUCCESS':
      if (current.status !== 'loading') return current;
      return { status: 'idle', errorMessage: null, contentUnlocked: true };
    case 'UNAUTHORIZED':
      if (current.status !== 'loading') return current;
      return { status: 'error', errorMessage: MSG_WRONG_PASSWORD, contentUnlocked: false };
    case 'RATE_LIMITED':
      if (current.status !== 'loading') return current;
      return { status: 'rate_limited', errorMessage: MSG_RATE_LIMITED, contentUnlocked: false };
    case 'NOT_FOUND':
      if (current.status !== 'loading') return current;
      return { status: 'error', errorMessage: MSG_NOT_FOUND, contentUnlocked: false };
    case 'GONE':
      if (current.status !== 'loading') return current;
      return { status: 'error', errorMessage: MSG_GONE, contentUnlocked: false };
    case 'ERROR':
      if (current.status !== 'loading') return current;
      return { status: 'error', errorMessage: event.message ?? MSG_GENERIC, contentUnlocked: false };
    case 'COOLDOWN_ELAPSED':
      if (current.status !== 'rate_limited') return current;
      return { status: 'idle', errorMessage: null, contentUnlocked: false };
    default:
      return current;
  }
}

export function eventForStatus(status: number): GateEvent {
  switch (status) {
    case 401:
      return { type: 'UNAUTHORIZED' };
    case 429:
      return { type: 'RATE_LIMITED' };
    case 404:
      return { type: 'NOT_FOUND' };
    case 410:
      return { type: 'GONE' };
    default:
      return { type: 'ERROR' };
  }
}

export function filenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const ext = header.match(/filename\*=(?:UTF-8'')?([^;]+)/i);
  if (ext?.[1]) {
    try {
      return decodeURIComponent(ext[1].trim().replace(/^"|"$/g, ''));
    } catch {}
  }
  const plain = header.match(/filename="?([^"\n;]+)"?/i);
  if (plain?.[1]) return plain[1].trim();
  return null;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface PasswordGateProps {
  slug: string;
  resourceType: 'paste' | 'file';
  onUnlock?: (data: PasteViewResponse) => void;
}

export function PasswordGate({ slug, resourceType, onUnlock }: PasswordGateProps) {
  const router = useRouter();
  const [state, dispatch] = useReducer(nextState, initialGateState);
  const [password, setPassword] = useState('');
  const cooldownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
    },
    [],
  );

  const formEnabled = isFormEnabled(state.status);
  const isLoading = state.status === 'loading';
  const submitDisabled = !formEnabled;
  const submitLabel = resourceType === 'file' ? 'Download File' : 'Unlock';

  const handleRateLimited = () => {
    dispatch({ type: 'RATE_LIMITED' });
    if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
    cooldownTimer.current = setTimeout(() => {
      dispatch({ type: 'COOLDOWN_ELAPSED' });
      cooldownTimer.current = null;
    }, RATE_LIMIT_COOLDOWN_MS);
  };

  const handlePasteUnlock = async () => {
    try {
      const data = await unlockPaste(slug, password);
      dispatch({ type: 'SUCCESS' });
      if (onUnlock) onUnlock(data);
      else router.push(`/${slug}`);
    } catch (err) {
      if (err instanceof APIError) {
        if (err.status === 401) setPassword('');
        if (err.status === 429) handleRateLimited();
        else dispatch(eventForStatus(err.status));
      } else dispatch({ type: 'ERROR' });
    }
  };

  const handleFileUnlock = async () => {
    try {
      const response = await unlockFile(slug, password);
      if (response.ok) {
        const blob = await response.blob();
        const filename = filenameFromContentDisposition(response.headers.get('Content-Disposition')) ?? slug;
        triggerBlobDownload(blob, filename);
        dispatch({ type: 'SUCCESS' });
        return;
      }
      if (response.status === 401) setPassword('');
      if (response.status === 429) handleRateLimited();
      else dispatch(eventForStatus(response.status));
    } catch {
      dispatch({ type: 'ERROR' });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formEnabled) return;
    dispatch({ type: 'SUBMIT' });
    if (resourceType === 'file') await handleFileUnlock();
    else await handlePasteUnlock();
  };

  return (
    <Workspace viewer>
      <section className="dv-card">
        <div className="dv-symbol">
          <Icon name="lock" />
        </div>
        <h1>Protected {resourceType}</h1>
        <p>Enter the password to {resourceType === 'file' ? 'download this file' : 'read this paste'}.</p>
        <form onSubmit={handleSubmit}>
          <label>
            Password
            <input
              type="password"
              id="password"
              autoComplete="off"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={!formEnabled}
            />
          </label>
          {state.errorMessage && <p role="alert">{state.errorMessage}</p>}
          {resourceType === 'file' && state.contentUnlocked && <p role="status">Download started.</p>}
          <button type="submit" className="dc-primary" disabled={submitDisabled}>
            {isLoading ? (
              <Busy inline label="Processing" />
            ) : state.status === 'rate_limited' ? (
              'Please wait'
            ) : (
              submitLabel
            )}
          </button>
        </form>
      </section>
    </Workspace>
  );
}
export default PasswordGate;
