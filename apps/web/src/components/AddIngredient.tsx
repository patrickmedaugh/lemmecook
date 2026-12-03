import { useId, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { suggestIngredients } from '../lib/food';

interface Props {
  onAdd: (text: string) => void;
}

const MAX_SUGGESTIONS = 6;

/**
 * Type-to-add with autocomplete (suggestions from packages/core). Pasting a
 * list like "eggs, milk, 2 onions" adds every item at once; core splits it.
 */
export function AddIngredient({ onAdd }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(true);
  const listId = useId();
  const inputId = useId();

  const trimmed = query.trim();
  const suggestions = trimmed.length > 0 ? suggestIngredients(trimmed).slice(0, MAX_SUGGESTIONS) : [];
  const showList = open && suggestions.length > 0;

  function add(text: string) {
    if (!text.trim()) return;
    onAdd(text);
    setQuery('');
    setActive(-1);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    add(showList && active >= 0 ? suggestions[active]! : query);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!showList) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    if (!/[,;\n]/.test(text)) return;
    e.preventDefault();
    add(query ? `${query}, ${text}` : text);
  }

  return (
    <form onSubmit={submit} className="inline-form" role="search" aria-label="Add ingredients">
      <div className="autocomplete" style={{ flex: 1 }}>
        <label htmlFor={inputId} className="sr-only">
          Add an ingredient (or paste a list)
        </label>
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          autoCapitalize="none"
          placeholder="Add: eggs, milk, 2 onions…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onBlur={() => setOpen(false)}
          onFocus={() => setOpen(true)}
        />
        <ul id={listId} role="listbox" aria-label="Suggestions" className="suggestions" hidden={!showList}>
          {suggestions.map((s, i) => (
            <li
              key={s}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown so the click lands before the input's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault();
                add(s);
              }}
            >
              {s}
            </li>
          ))}
        </ul>
      </div>
      <button className="btn btn-primary" type="submit">
        Add
      </button>
    </form>
  );
}
