interface Commands {
  save: () => void;
  all: () => void;
  current: () => void;
  close: () => void;
}
export function shortcut(e: KeyboardEvent, commands: Commands) {
  const mod = e.ctrlKey || e.metaKey;
  const action =
    mod && e.key.toLowerCase() === 's'
      ? commands.save
      : mod && e.key === "'"
        ? commands.all
        : mod && e.key === 'Enter'
          ? commands.current
          : e.key === 'Escape'
            ? commands.close
            : null;
  if (!action) return false;
  e.preventDefault();
  action();
  return true;
}
