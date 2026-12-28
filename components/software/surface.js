let surface;

export function attachSurface(nextSurface) {
  surface = nextSurface;
  return () => {
    if (surface === nextSurface) surface = undefined;
  };
}

// With keep, the screen is updated in place: open lists, filters and typed text stay as they are.
export function renderScreen(screen, { keep = false } = {}) {
  surface?.setScreen(screen, keep);
}

export function renderNotice(message, type) {
  surface?.setNotice(message, type);
}
