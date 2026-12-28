import { storage } from '../../core/storage';
import { SOUND_KEY } from '../../core/config';
import { make, button } from '../../utils/dom';
import { savedSounds, unlockSound, playVerdictSound, readSound } from './audio';
export function soundOptions() {
  const section = make('details', null, 'sound-options');
  section.append(make('summary', '评测音效'));
  const current = savedSounds();
  const wasEnabled = current.enabled ?? Boolean(current.ac || current.other);
  const message = make('p', '', 'err');
  message.setAttribute('role', 'status');
  const enabled = make('input');
  enabled.type = 'checkbox';
  enabled.name = 'verdictSounds';
  enabled.checked = wasEnabled;
  const enableLabel = make('label');
  enableLabel.append(enabled, ' 播放评测音效');
  section.append(enableLabel);
  function audioInput(key: 'ac' | 'other', label: string) {
    const choose = make('input');
    choose.type = 'file';
    choose.accept = 'audio/*,.wav,.mp3,.ogg,.m4a';
    choose.hidden = true;
    const caption = make('p', label, 'sound-caption');
    const name = make('p', '', 'muted sound-name');
    name.setAttribute('aria-live', 'polite');
    const change = button(current[key] ? '更换音频' : '选择音频');
    const preview = button('试听');
    change.setAttribute('aria-label', (current[key] ? '更换' : '选择') + label);
    preview.setAttribute('aria-label', '试听' + label);
    const updateName = () => {
      const selected = choose.files?.[0];
      name.textContent = selected
        ? '待保存：' + selected.name
        : current[key]
          ? '当前：' + (current[key === 'ac' ? 'acName' : 'otherName'] || '已保存音频')
          : '未设置';
      preview.disabled = !selected && !current[key];
    };
    updateName();
    change.addEventListener('click', () => choose.click());
    choose.addEventListener('change', updateName);
    preview.addEventListener('click', async () => {
      try {
        unlockSound().catch(() => {});
        const data = (await readSound(choose.files?.[0])) || current[key];
        if (!data) {
          message.textContent = '请先选择音频。';
          return;
        }
        if (!section.isConnected) return;
        await playVerdictSound(data);
        message.textContent = '';
      } catch {
        message.textContent = '无法播放，请检查音频格式。';
      }
    });
    const actions = make('div', null, 'sound-actions');
    actions.append(change, preview);
    section.append(caption, name, choose, actions);
    return choose;
  }
  const ac = audioInput('ac', 'AC 音效');
  const other = audioInput('other', '非 AC 音效');
  section.append(message);
  function hasChanges() {
    return !!(enabled.checked !== wasEnabled || ac.files?.length || other.files?.length);
  }
  async function readChanges() {
    try {
      const play = enabled.checked;
      const acFile = ac.files?.[0],
        otherFile = other.files?.[0];
      const [newAc, newOther] = await Promise.all([readSound(acFile), readSound(otherFile)]);
      if (play && !newAc && !newOther && !current.ac && !current.other)
        throw new Error('请至少选择一个音效。');
      const sounds = { ...storage.get(SOUND_KEY, {}), enabled: play };
      if (newAc) Object.assign(sounds, { ac: newAc, acName: acFile?.name });
      if (newOther) Object.assign(sounds, { other: newOther, otherName: otherFile?.name });
      message.textContent = '';
      return sounds;
    } catch (error) {
      section.open = true;
      message.textContent = error instanceof Error ? error.message : '读取音效失败。';
      return null;
    }
  }
  return { section, hasChanges, readChanges };
}
