import { make } from '../../utils/dom';
import controls from './controls.css';
import settingsCss from '../settings/styles.css';
const skin = controls + settingsCss;
export function shell(host: HTMLElement) {
  const root = host.attachShadow({ mode: 'closed' });
  root.append(make('style', skin));
  return root;
}
