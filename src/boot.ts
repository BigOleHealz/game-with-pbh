// Loads the 3D fighters, then starts the game. A fighter whose model isn't on this computer is left out.
import { LOOKS } from './looks/index.ts';
import { ROSTER, type CharId } from './moves.ts';

const files = import.meta.glob<string>('/models/*.glb', { query: '?url', import: 'default', eager: true });

async function loadModels() {
  const urls = new Map(Object.entries(files).map(([path, url]) => [path.slice(8, -4), url]));
  if (!urls.size) return;
  const [{ Puppet }, { modelLook }, { MODELS }] = await Promise.all([
    import('./puppet.ts'),
    import('./looks/model.ts'),
    import('./looks/models.ts'),
  ]);
  await Promise.all(
    Object.entries(MODELS).map(async ([id, look]) => {
      const url = urls.get(id);
      if (!url) return;
      try {
        LOOKS[id as CharId] = modelLook(await Puppet.load(url, look.height), look);
      } catch (e) {
        console.error(`Could not load ${id}'s model`, e);
      }
    }),
  );
}

await loadModels();
const ready = ROSTER.filter((id) => id in LOOKS);
ROSTER.splice(0, ROSTER.length, ...ready);
await import('./main.ts');
