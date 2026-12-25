// Loads the 3D fighters, then starts the game. A fighter whose model isn't on this computer is left out. Those of real
// people aren't in the repository.
import { LOOKS } from './looks/index.ts';
import { ROSTER, type CharId } from './moves.ts';

const files = import.meta.glob<string>(['/models/*.glb', '/src/looks/*.glb'], {
  query: '?url',
  import: 'default',
  eager: true,
});

/** Says on screen which fighters are left out and why. A click closes it. */
function notice(lines: string[]) {
  const box = document.createElement('div');
  box.id = 'notice';
  box.textContent = [...lines, 'Click to close.'].join('\n');
  box.style.cssText = `position: fixed; inset: 12px 12px auto; z-index: 10; margin: auto; max-width: 640px; padding: 12px 18px;
    background: #14061f; border: 2px solid #ffec3d; color: #fff; font: 16px/1.5 system-ui, sans-serif;
    text-align: center; white-space: pre-line; cursor: pointer`;
  box.onclick = () => box.remove();
  document.body.append(box);
}

async function loadModels() {
  const urls = new Map(
    Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]),
  );
  const [{ Puppet }, { modelLook }, { MODELS }] = await Promise.all([
    import('./puppet.ts'),
    import('./looks/model.ts'),
    import('./looks/models.ts'),
  ]);
  const missing: string[] = [],
    broken: string[] = [];
  await Promise.all(
    Object.entries(MODELS).map(async ([id, look]) => {
      const url = urls.get(id);
      if (!url) return missing.push(id);
      try {
        LOOKS[id as CharId] = modelLook(
          await Puppet.load(url, look.height, 'hands' in look ? look.hands : undefined),
          look,
        );
      } catch (e) {
        console.error(`Could not load ${id}'s model`, e);
        broken.push(id);
      }
    }),
  );
  const list = (ids: string[]) => ids.sort().join(', ').toUpperCase(),
    lines = [];
  if (missing.length) lines.push(`Left out: ${list(missing)}. No 3D model in the models folder.`);
  if (broken.length) lines.push(`Left out: ${list(broken)}. The 3D model is out of date or damaged.`);
  // a published game never has the private models, so there it is not worth a message
  if (lines.length && (import.meta.env.DEV || broken.length))
    notice([...lines, 'Put the current files in the models folder, then reload.']);
}

await loadModels();
const ready = ROSTER.filter((id) => id in LOOKS);
ROSTER.splice(0, ROSTER.length, ...ready);
await import('./main.ts');
