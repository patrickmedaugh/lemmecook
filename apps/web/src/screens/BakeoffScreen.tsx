import { useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { ON_DEVICE_MODELS, chooseModel, type OnDeviceModelId } from '@lemmecook/vision';
import { CameraIcon, CloseIcon, ImageIcon, InfoIcon } from '../components/Icons';
import { formatMb, formatPercent, formatSeconds, formatResults } from '../lib/bakeoffText';
import { ON_DEVICE_PASS_MARK, meetsPassMark } from '../lib/food';
import { hasWebGpu, isCached } from '../lib/readers';
import type { Action, ReaderSlot } from '../state/actions';
import type { BakeoffState, ReaderRun, RoundReader } from '../state/reducer';

interface Props {
  bakeoff: BakeoffState;
  photoUrl: string | null;
  photoError: string | null;
  dispatch: (a: Action) => void;
  onPhoto: (file: File) => void;
  onRetryOnDevice: () => void;
  onCompare: () => void;
  onAddToList: (slot: ReaderSlot) => void;
}

const MODEL_IDS = Object.keys(ON_DEVICE_MODELS) as OnDeviceModelId[];

/** "LFM2.5-VL 1.6B (default, needs WebGPU)" -> "LFM2.5-VL 1.6B": short enough for a phone-width picker. */
const shortName = (label: string) => label.replace(/\s*\(.*\)\s*$/, '');
/** The bracketed part, shown under the picker where it can wrap: "Default, needs WebGPU". */
function modelDetail(label: string): string {
  const inner = /\(([^)]*)\)\s*$/.exec(label)?.[1]?.trim();
  return inner ? inner.charAt(0).toUpperCase() + inner.slice(1) : '';
}

export function BakeoffScreen({ bakeoff, photoUrl, photoError, dispatch, onPhoto, onRetryOnDevice, onCompare, onAddToList }: Props) {
  const [missed, setMissed] = useState('');
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const [gpu, setGpu] = useState<boolean | null>(null);
  const [cached, setCached] = useState<Partial<Record<OnDeviceModelId, boolean>>>({});
  // Without WebGPU the reader swaps a WebGPU-only model for the smaller one (packages/vision).
  const choice = gpu === null ? { modelId: bakeoff.modelId, fellBack: false } : chooseModel(bakeoff.modelId, gpu);
  const model = ON_DEVICE_MODELS[choice.modelId];
  const firstRun = !bakeoff.modelsDownloaded.includes(bakeoff.modelId) && !cached[choice.modelId];

  // A new photo: bring the readers (and the download progress) into view.
  useEffect(() => {
    if (!bakeoff.roundId) return;
    document.getElementById('compare-title')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [bakeoff.roundId]);

  useEffect(() => {
    let live = true;
    hasWebGpu().then(
      (ok) => live && setGpu(ok),
      () => live && setGpu(false),
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    const id = choice.modelId;
    isCached(id).then(
      (yes) => live && setCached((c) => ({ ...c, [id]: yes })),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [choice.modelId]);
  const busy = bakeoff.onDevice.status === 'running' || bakeoff.cloud.status === 'running';
  const current = bakeoff.rounds.find((r) => r.id === bakeoff.roundId);
  const resultsText = formatResults(bakeoff.rounds);

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onPhoto(file);
  }

  function addMissed(e: FormEvent) {
    e.preventDefault();
    dispatch({ type: 'addMissed', text: missed });
    setMissed('');
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(resultsText);
      setCopied('done');
    } catch {
      setCopied('failed');
    }
  }

  return (
    <main className="content" data-screen="bakeoff">
      <header className="screen-head">
        <h1>Photo bake-off</h1>
        <p>
          Which photo reader is good enough? Take a photo of your fridge or pantry, then tick what each reader got
          right.
        </p>
      </header>

      <section className="card" aria-labelledby="photo-title">
        <h2 id="photo-title">1. Your photo</h2>
        <label className="field" htmlFor="model">
          On-device reader
        </label>
        <select
          id="model"
          value={bakeoff.modelId}
          disabled={busy}
          onChange={(e) => dispatch({ type: 'selectModel', modelId: e.target.value as OnDeviceModelId })}
        >
          {MODEL_IDS.map((id) => (
            <option key={id} value={id}>
              {shortName(ON_DEVICE_MODELS[id].label)} · {formatMb(ON_DEVICE_MODELS[id].approxDownloadMb)}
            </option>
          ))}
        </select>
        {modelDetail(ON_DEVICE_MODELS[bakeoff.modelId].label) ? (
          <p className="muted" data-testid="model-note" style={{ marginTop: 8 }}>
            {modelDetail(ON_DEVICE_MODELS[bakeoff.modelId].label)}
          </p>
        ) : null}
        {choice.fellBack ? (
          <p className="muted" data-testid="fallback-note" style={{ marginTop: 8 }}>
            This browser can’t use WebGPU (the phone’s fast graphics feature), so the smaller {model.label} reader is
            used instead.
          </p>
        ) : null}
        <p className="muted" data-testid="download-note" style={{ marginTop: 8 }}>
          {firstRun
            ? `First time only: a one-time download of about ${formatMb(model.approxDownloadMb)}. Use Wi-Fi. After that it's saved in this browser.`
            : 'Already downloaded on this device.'}
        </p>
        <div className="btn-row">
          <input
            id="photo-camera"
            className="file-input"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={pick}
            disabled={busy}
          />
          <label htmlFor="photo-camera" className="btn btn-primary btn-big">
            <CameraIcon /> Take a photo
          </label>
          <input
            id="photo-gallery"
            className="file-input"
            type="file"
            accept="image/*"
            onChange={pick}
            disabled={busy}
            data-testid="photo-gallery"
          />
          <label htmlFor="photo-gallery" className="btn btn-big">
            <ImageIcon /> Choose a photo
          </label>
        </div>
        {photoError ? (
          <p className="error" role="alert" style={{ marginTop: 12 }}>
            {photoError}
          </p>
        ) : null}
        {photoUrl ? (
          <img src={photoUrl} alt="The photo being read" className="photo-preview" style={{ marginTop: 12 }} />
        ) : null}
      </section>

      {bakeoff.photo ? (
        <section aria-labelledby="compare-title">
          <h2 id="compare-title">2. What each reader found</h2>
          <p className="muted">Tick ✓ if it's really there, ✗ if it isn't.</p>
          <div className="side-by-side">
            <ReaderColumn
              slot="onDevice"
              title="On this phone"
              privacy="Private: the photo stays on this phone."
              run={bakeoff.onDevice}
              score={current?.onDevice}
              downloadMb={model.approxDownloadMb}
              dispatch={dispatch}
              onRetry={onRetryOnDevice}
              onAddToList={() => onAddToList('onDevice')}
            />
            <ReaderColumn
              slot="cloud"
              title="Gemini (Google)"
              run={bakeoff.cloud}
              score={current?.cloud}
              dispatch={dispatch}
              onRetry={onCompare}
              onAddToList={() => onAddToList('cloud')}
              before={
                <>
                  <div className="note" data-testid="google-note">
                    <InfoIcon />
                    <p>
                      This photo goes to Google to be read. Google may use free-tier photos to improve its products.
                    </p>
                  </div>
                  <button type="button" className="btn btn-primary btn-block" onClick={onCompare} disabled={busy}>
                    Compare with Gemini
                  </button>
                </>
              }
            />
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <h3>Anything both missed?</h3>
            <form className="inline-form" onSubmit={addMissed}>
              <label htmlFor="missed-input" className="sr-only">
                Add an item both readers missed
              </label>
              <input
                id="missed-input"
                type="text"
                placeholder="e.g. butter"
                value={missed}
                onChange={(e) => setMissed(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                Add
              </button>
            </form>
            {bakeoff.missed.length > 0 ? (
              <ul className="chips" aria-label="Items both missed">
                {bakeoff.missed.map((name, i) => (
                  <li key={name} className="chip">
                    {name}
                    <button
                      type="button"
                      className="btn btn-icon"
                      aria-label={`Remove ${name}`}
                      onClick={() => dispatch({ type: 'removeMissed', index: i })}
                    >
                      <CloseIcon />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="card" aria-labelledby="results-title">
        <h2 id="results-title">Your results</h2>
        <p className="muted">
          Kept on this phone (no photos are saved). Pass mark for on-device: finds at least{' '}
          {formatPercent(ON_DEVICE_PASS_MARK.found)}, no more than {formatPercent(ON_DEVICE_PASS_MARK.wrong)} wrong,
          under {ON_DEVICE_PASS_MARK.seconds} seconds, download {formatMb(ON_DEVICE_PASS_MARK.downloadMb)} or less.
        </p>
        {bakeoff.rounds.length === 0 ? (
          <p>No results yet. Read a photo and tick the items.</p>
        ) : (
          <>
            <label htmlFor="results-text" className="field">
              Results to paste into the demo page
            </label>
            <textarea id="results-text" className="results" readOnly value={resultsText} />
            <div className="btn-row" style={{ marginTop: 10 }}>
              <button type="button" className="btn btn-primary" onClick={() => void copy()}>
                Copy results
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (window.confirm('Delete all saved bake-off results on this phone?')) dispatch({ type: 'clearRounds' });
                }}
              >
                Clear results
              </button>
            </div>
            <p role="status" aria-live="polite" className="muted" style={{ marginTop: 8 }}>
              {copied === 'done' ? 'Copied. Paste it into the demo page on GitHub.' : null}
              {copied === 'failed' ? "Couldn't copy automatically: select the text above and copy it." : null}
            </p>
          </>
        )}
      </section>
    </main>
  );
}

interface ColumnProps {
  slot: ReaderSlot;
  title: string;
  privacy?: string;
  run: ReaderRun;
  score?: RoundReader;
  downloadMb?: number;
  before?: ReactNode;
  dispatch: (a: Action) => void;
  onRetry: () => void;
  onAddToList: () => void;
}

function Progress({ run, downloadMb }: { run: ReaderRun; downloadMb?: number }) {
  const p = run.progress;
  if (p?.stage === 'downloading') {
    const total = p.totalBytes ?? (downloadMb ? downloadMb * 1e6 : undefined);
    const loaded = p.loadedBytes ?? 0;
    return (
      <div role="status" aria-live="polite">
        <p>
          Downloading the reader (one time only): {formatMb(loaded / 1e6)}
          {total ? ` of ${formatMb(total / 1e6)}` : ''}
        </p>
        <progress value={loaded} max={total} aria-label="Download progress" />
      </div>
    );
  }
  return (
    <div className="loading" role="status" aria-live="polite" style={{ padding: '8px 0' }}>
      <span className="spinner" aria-hidden="true" />
      <span>{p?.stage === 'loading' ? 'Getting the reader ready…' : 'Looking in your fridge…'}</span>
    </div>
  );
}

function ReaderColumn({ slot, title, privacy, run, score, downloadMb, before, dispatch, onRetry, onAddToList }: ColumnProps) {
  const items = run.result?.items ?? [];
  const untick = run.ticks.filter((t) => t === null).length;
  return (
    <div className="card reader-col" data-reader={slot} aria-label={title} role="region">
      <h3>{title}</h3>
      {privacy ? <p className="muted">{privacy}</p> : null}
      {run.status !== 'done' && run.status !== 'running' ? before : null}
      {run.status === 'running' ? <Progress run={run} downloadMb={downloadMb} /> : null}
      {run.status === 'error' && run.error ? (
        <div role="alert">
          <p className="error">{run.error.message}</p>
          <button type="button" className="btn" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : null}
      {run.status === 'done' && run.result ? (
        <>
          <p data-testid={`${slot}-time`}>
            Took <strong>{formatSeconds(run.result.ms)}</strong>
          </p>
          {items.length === 0 ? <p className="muted">It didn't find any food.</p> : null}
          <ul className="reader-items">
            {items.map((item, i) => {
              const tick = run.ticks[i] ?? null;
              const set = (t: 'right' | 'wrong') =>
                dispatch({ type: 'tick', slot, index: i, tick: tick === t ? null : t });
              return (
                <li key={`${item.name}-${i}`} className="reader-item">
                  <span className="reader-item-name">
                    <span>{item.name}</span>
                    {item.amount ? <span className="muted"> · {item.amount}</span> : null}
                  </span>
                  <span className="tick-group">
                    <button
                      type="button"
                      className="tick right"
                      aria-pressed={tick === 'right'}
                      aria-label={`${item.name} is right`}
                      onClick={() => set('right')}
                    >
                      ✓
                    </button>
                    <button
                      type="button"
                      className="tick wrong"
                      aria-pressed={tick === 'wrong'}
                      aria-label={`${item.name} is wrong`}
                      onClick={() => set('wrong')}
                    >
                      ✗
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
          {score ? (
            <dl className="scores" aria-label={`${title} score`} data-testid={`${slot}-score`}>
              <div className="score">
                <dt>Found</dt>
                <dd>{formatPercent(score.score.found)}</dd>
              </div>
              <div className="score">
                <dt>Wrong</dt>
                <dd>{formatPercent(score.score.wrong)}</dd>
              </div>
              <div className="score">
                <dt>Speed</dt>
                <dd>{formatSeconds(score.ms)}</dd>
              </div>
            </dl>
          ) : null}
          {score && downloadMb !== undefined ? (
            <p data-testid="pass-mark" style={{ marginTop: 8, fontWeight: 700 }}>
              {meetsPassMark(score.score, score.ms / 1000, downloadMb)
                ? '✓ Meets the pass mark on this photo'
                : '✗ Below the pass mark on this photo'}
            </p>
          ) : null}
          {untick > 0 && items.length > 0 ? (
            <p className="muted" style={{ marginTop: 8 }}>
              {untick} not ticked yet: tick them all for a fair score.
            </p>
          ) : null}
          {items.length > 0 ? (
            <button type="button" className="btn btn-block" style={{ marginTop: 10 }} onClick={onAddToList}>
              Add these to my list
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
