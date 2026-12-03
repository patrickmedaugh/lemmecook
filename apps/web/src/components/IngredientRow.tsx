import { useState, type FormEvent } from 'react';
import type { Ingredient } from '@lemmecook/core';
import { CHECK_THIS_LABEL } from '../lib/food';
import { SOURCE_LABEL, type IngredientStatus } from '../lib/present';
import { CloseIcon } from './Icons';

interface Props {
  item: Ingredient;
  status: IngredientStatus;
  onSave: (name: string, amount: string) => void;
  onRemove: () => void;
}

/** One list item: tap to rename or change the amount, ✕ to remove. */
export function IngredientRow({ item, status, onSave, onRemove }: Props) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.rawName ?? item.name);
  const [amount, setAmount] = useState(item.amount ?? '');

  function startEdit() {
    setName(item.name);
    setAmount(item.amount ?? '');
    setEditing(true);
  }

  function save(e: FormEvent) {
    e.preventDefault();
    onSave(name, amount);
    setEditing(false);
  }

  const className = `item${status.skipped ? ' skipped' : ''}`;

  if (editing) {
    return (
      <li className={className} data-id={item.id}>
        <form className="edit-form" onSubmit={save} aria-label={`Edit ${item.name}`}>
          <div>
            <label className="field" htmlFor={`name-${item.id}`}>
              Name
            </label>
            <input
              id={`name-${item.id}`}
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="field" htmlFor={`amount-${item.id}`}>
              Amount
            </label>
            <input
              id={`amount-${item.id}`}
              type="text"
              placeholder="e.g. about 6"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="btn-row">
            <button className="btn btn-primary" type="submit">
              Save
            </button>
            <button className="btn" type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      </li>
    );
  }

  const label = [
    item.name,
    item.amount ? `(${item.amount})` : '',
    status.checkThis ? ', check this' : '',
    status.skipped ? `, ${status.skipped}` : '',
  ].join(' ');

  return (
    <li className={className} data-id={item.id}>
      <button type="button" className="item-main" onClick={startEdit} aria-label={`Edit ${label.trim()}`}>
        <span className="item-name">{item.name}</span>
        {item.amount ? <span className="item-amount">{item.amount}</span> : null}
        {item.rawName && !item.rawName.toLowerCase().includes(item.name.toLowerCase()) ? (
          <span className="item-amount">(you wrote “{item.rawName}”)</span>
        ) : null}
        {item.source !== 'typed' ? <span className="tag tag-source">{SOURCE_LABEL[item.source]}</span> : null}
        {status.checkThis ? <span className="tag tag-check">? {CHECK_THIS_LABEL}</span> : null}
        {status.skipped ? <span className="tag tag-skip">{status.skipped}</span> : null}
      </button>
      <button type="button" className="btn btn-icon" aria-label={`Remove ${item.name}`} onClick={onRemove}>
        <CloseIcon />
      </button>
    </li>
  );
}
