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
  disabled?: boolean;
}

export function ShareSettings<T extends string>({ expiryOptions, expiresIn, setExpiresIn, choices,
  visibility, setVisibility, password, setPassword, disabled }: SettingsProps<T>) {
  return (
    <>
      <label className="dc-field">Expires in
        <select id="expires_in" name="expires_in" value={expiresIn} disabled={disabled}
          onChange={e => setExpiresIn(e.target.value)}>
          {expiryOptions.map(option => <option key={option.duration} value={option.duration}>{option.label}</option>)}
        </select>
      </label>
      <fieldset className="dc-access" disabled={disabled}>
        <legend>Visibility</legend>
        <div>
          {choices.map(({value, label}) => (
            <label key={value}>
              <input type="radio" name="visibility" value={value} checked={visibility === value}
                onChange={() => setVisibility(value)} />
              {label}
            </label>
          ))}
        </div>
        <p>{visibility === 'public' ? 'Listed in the public feed.' : visibility === 'unlisted'
          ? 'Anyone with the link can open it.' : 'Requires a password to open.'}</p>
      </fieldset>
      {visibility === 'password_protected' && (
        <label className="dc-field">Password
          <input type="password" id="password" name="password" autoComplete="new-password"
            value={password} onChange={e => setPassword(e.target.value)} disabled={disabled} />
        </label>
      )}
    </>
  );
}
