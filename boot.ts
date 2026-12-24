// What the page does before the game: check the browser can run it, show the content warning, then load it.
const el = (id: string) => document.getElementById(id)!;

function fail(why: string) {
  el('warning').hidden = true;
  el('why').textContent = why;
  el('unsupported').hidden = false;
}

async function play() {
  el('warning').hidden = true;
  try {
    await import('./src/main.ts');
  } catch (e) {
    console.error(e);
    fail('The game failed to start. Reload the page to try again.');
  }
}

/** Show the warning until it is accepted by click, key or controller. */
function warn() {
  const button = el('enter');
  let done = false,
    held = false;
  const accept = () => {
    if (done) return;
    done = true;
    void play();
  };
  button.addEventListener('click', accept);
  el('warning').hidden = false;
  button.focus();
  // Acts when A is let go, so the same press doesn't also pick something on the title screen.
  const poll = () => {
    if (done) return;
    const down = [...(navigator.getGamepads?.() ?? [])].some((p) => p?.buttons[0]?.pressed);
    if (held && !down) return accept();
    held = down;
    requestAnimationFrame(poll);
  };
  poll();
}

if (!document.createElement('canvas').getContext('webgl2'))
  fail('This game needs WebGL2, which this browser does not provide.');
// `?debug` is for tests and development, which drive the game straight away.
else if (new URLSearchParams(location.search).has('debug')) void play();
else warn();
