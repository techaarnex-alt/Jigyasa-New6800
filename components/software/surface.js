let surface;

export function attachSurface(nextSurface) {
  surface = nextSurface;
  return () => {
    if (surface === nextSurface) surface = undefined;
  };
}

export function renderScreen(screen) {
  surface?.setScreen(screen);
}

export function renderNotice(message, type) {
  surface?.setNotice(message, type);
}
