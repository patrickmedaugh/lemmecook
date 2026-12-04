import type { ReactNode } from 'react';
import type { Screen } from '../testHook';
import { BowlIcon, CameraIcon, FridgeIcon, LeafIcon } from './Icons';

const TABS: { screen: Screen; label: string; icon: ReactNode }[] = [
  { screen: 'ingredients', label: 'My kitchen', icon: <FridgeIcon /> },
  { screen: 'diet', label: 'Diet', icon: <LeafIcon /> },
  { screen: 'recipes', label: 'Recipes', icon: <BowlIcon /> },
  { screen: 'bakeoff', label: 'Bake-off', icon: <CameraIcon /> },
];

export function Tabs({ current, onGo }: { current: Screen; onGo: (screen: Screen) => void }) {
  const active = current === 'recipe' ? 'recipes' : current;
  return (
    <nav className="tabs" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.screen}
          type="button"
          className="tab"
          aria-current={active === t.screen ? 'page' : undefined}
          onClick={() => onGo(t.screen)}
        >
          {t.icon}
          <span className="tab-label">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
