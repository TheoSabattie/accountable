import { Moon, Sun } from 'lucide-react';
import { t } from '../i18n';
import { useMode } from '../lib/mode';

/** The light/dark switch at the bottom of the rail: a moon in light mode, a sun in dark mode. */
export function ModeToggle() {
  const { mode, toggleMode } = useMode();
  const label = mode === 'dark' ? t('mode.toLight') : t('mode.toDark');
  const Icon = mode === 'dark' ? Sun : Moon;
  return (
    <button
      type="button"
      className="rail-item rail-mode"
      aria-label={label}
      title={label}
      onClick={toggleMode}
    >
      <Icon aria-hidden="true" />
    </button>
  );
}
