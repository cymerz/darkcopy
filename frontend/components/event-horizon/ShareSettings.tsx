import { useState, type ReactNode } from 'react';
import { Icon } from './Workspace';
import type { ExpiryOption } from '@/lib/types';

interface SettingsProps<T extends string> {
  expiryOptions: ExpiryOption[];
  expiresIn: string;
  setExpiresIn: (value: string) => void;
  choices: { value: T; label: string }[];
  visibility: T;
  setVisibility: (value: T) => void;
  password: string;
  setPassword: (value: string) => void;
  children?: ReactNode;
  disabled?: boolean;
}

export function ShareSettings<T extends string>({
  expiryOptions,
  expiresIn,
  setExpiresIn,
  choices,
  visibility,
  setVisibility,
  password,
  setPassword,
  children,
  disabled,
}: SettingsProps<T>) {
  const [open, setOpen] = useState(false);
  const protectedLink = visibility === 'password_protected';
  const titleCase = (s: string) => s.slice(0, 1) + s.slice(1).toLowerCase();
  return (
    <>
      <div className="dc-prefs">
        <label className="dc-pick">
          <Icon name="clock" />
          {expiryOptions.find((x) => String(x.duration) === expiresIn)?.label}
          <Icon name="down" />
          <select
            aria-label="Expires in"
            name="expires_in"
            value={expiresIn}
            disabled={disabled}
            onChange={(e) => setExpiresIn(e.target.value)}
          >
            {expiryOptions.map((x) => (
              <option key={x.duration} value={x.duration}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label className="dc-pick">
          <Icon name="link" />
          {titleCase(choices.find((x) => x.value === visibility)?.label ?? '')}
          <Icon name="down" />
          <select
            aria-label="Visibility"
            name="visibility"
            value={visibility}
            disabled={disabled}
            onChange={(e) => {
              setVisibility(e.target.value as T);
              setPassword('');
            }}
          >
            {choices.map((x) => (
              <option key={x.value} value={x.value}>
                {titleCase(x.label)}
              </option>
            ))}
          </select>
        </label>
        <p aria-live="polite">
          {visibility === 'public'
            ? 'Listed in the public feed.'
            : protectedLink
              ? 'Requires a link and password.'
              : children
                ? 'Anyone with the link can read it.'
                : 'Anyone with the link can download it.'}
        </p>
        {children && (
          <button
            className="dc-more"
            type="button"
            aria-expanded={open}
            aria-controls="dc-options"
            aria-label={open ? 'Hide options' : 'More options'}
            onClick={() => setOpen(!open)}
          >
            <Icon name="settings" />
            <span>{open ? 'Hide options' : 'More options'}</span>
          </button>
        )}
      </div>
      {(protectedLink || open) && (
        <div className="dc-extras" id="dc-options">
          {protectedLink && (
            <label>
              Password
              <input
                type="password"
                name="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={disabled}
              />
            </label>
          )}
          {open && children}
        </div>
      )}
    </>
  );
}

export function preferredExpiry(options: ExpiryOption[]) {
  return String((options.find((x) => x.duration === 1440) ?? options[0])?.duration ?? '');
}
