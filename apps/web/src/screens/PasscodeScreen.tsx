import { useState, type FormEvent } from 'react';
import { checkPasscode, toUiError } from '../lib/client';

interface Props {
  message?: string;
  onAccepted: (passcode: string) => void;
}

/** Asked once per phone; the app remembers it in this browser (S-00-1). */
export function PasscodeScreen({ message, onAccepted }: Props) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(message);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const passcode = value.trim();
    if (!passcode) {
      setError('Type the passcode first.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      if (await checkPasscode(passcode)) onAccepted(passcode);
      else setError('That passcode is not right. Try again.');
    } catch (err) {
      setError(toUiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content passcode" data-screen="passcode">
      <p className="brand">LemmeCook</p>
      <h1>What can you cook with what you have?</h1>
      <form className="card" onSubmit={submit} noValidate>
        <label className="field" htmlFor="passcode">
          Passcode
        </label>
        <p className="muted">You only need to type this once on this phone.</p>
        <input
          id="passcode"
          type="password"
          autoComplete="current-password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-describedby={error ? 'passcode-error' : undefined}
          aria-invalid={error ? true : undefined}
        />
        {error ? (
          <p id="passcode-error" className="error" role="alert" style={{ marginTop: 12 }}>
            {error}
          </p>
        ) : null}
        <button className="btn btn-primary btn-big btn-block" type="submit" disabled={busy} style={{ marginTop: 12 }}>
          {busy ? 'Checking…' : 'Start cooking'}
        </button>
      </form>
    </main>
  );
}
