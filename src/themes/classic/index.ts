import type { Theme } from '../types';
import styles from './styles.css';
import nightStyles from './night.css';

// Keep the historical absence of data-cfds-theme for the default theme.
export const classicTheme: Theme = {
  id: 'classic',
  name: '经典',
  styles,
  nightStyles,
  activate: () => document.documentElement.setAttribute('data-cfds-classic', ''),
  deactivate: () => document.documentElement.removeAttribute('data-cfds-classic'),
};
export const legacyTheme: Theme = { id: 'legacy', name: '旧版经典' };
