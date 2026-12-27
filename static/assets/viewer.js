let runtime;
const runtimeUrl = new URL('../vendor/model-viewer/model-viewer.min.js', import.meta.url);

for (const container of document.querySelectorAll('[data-viewer]')) {
  const stage = container.querySelector('[data-viewer-stage]');
  const open = container.querySelector('[data-viewer-open]');
  const poster = container.querySelector('[data-viewer-poster]');
  const controls = container.querySelector('[data-viewer-controls]');
  const status = container.querySelector('[data-viewer-status]');
  const fullscreen = container.querySelector('[data-viewer-fullscreen]');
  let model;
  let timeout;
  let attempts = 0;

  function restore(message = '') {
    clearTimeout(timeout);
    model?.remove();
    model = null;
    poster.hidden = false;
    controls.hidden = true;
    open.hidden = false;
    open.disabled = false;
    open.textContent = 'View in 3D';
    status.textContent = message;
  }

  function fail() {
    restore('The 3D preview could not be loaded. You can try again or use the downloads below.');
  }

  open.addEventListener('click', async () => {
    open.disabled = true;
    open.textContent = 'Loading 3D preview…';
    status.textContent = 'Loading the interactive preview.';
    try {
      runtime ||= import(runtimeUrl.href).catch((error) => { runtime = null; throw error; });
      await runtime;
      await customElements.whenDefined('model-viewer');
      const preview = document.createElement('model-viewer');
      model = preview;
      model.setAttribute('alt', container.dataset.alt);
      model.setAttribute('camera-controls', '');
      model.setAttribute('touch-action', 'pan-y');
      model.setAttribute('shadow-intensity', '0.65');
      model.setAttribute('camera-orbit', '35deg 70deg auto');
      model.setAttribute('interaction-prompt', 'none');
      model.setAttribute('loading', 'eager');
      model.addEventListener('load', () => {
        if (model !== preview) return;
        clearTimeout(timeout);
        poster.hidden = true;
        open.hidden = true;
        controls.hidden = false;
        status.textContent = 'Drag to rotate. Scroll or pinch to zoom. Keyboard arrow keys also rotate the model.';
      }, { once: true });
      model.addEventListener('error', () => { if (model === preview) fail(); }, { once: true });
      timeout = setTimeout(() => { if (model === preview) fail(); }, 60000);
      stage.append(model);
      const source = new URL(container.dataset.src, document.baseURI);
      // The renderer caches failed fetch promises. A retry needs a fresh URL.
      if (attempts++) source.searchParams.set('archive-preview-retry', String(attempts));
      model.src = source.href;
    } catch {
      fail();
    }
  });

  container.querySelector('[data-viewer-reset]').addEventListener('click', () => {
    if (!model) return;
    model.cameraOrbit = '35deg 70deg auto';
    model.cameraTarget = 'auto auto auto';
    model.fieldOfView = 'auto';
    model.jumpCameraToGoal();
  });

  fullscreen.hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement === container ? 'Exit fullscreen' : 'Fullscreen';
  });
  fullscreen.addEventListener('click', async () => {
    try {
      document.fullscreenElement ? await document.exitFullscreen() : await container.requestFullscreen();
    } catch {
      status.textContent = 'Fullscreen is unavailable in this browser.';
    }
  });
  container.querySelector('[data-viewer-close]').addEventListener('click', async () => {
    if (document.fullscreenElement === container) await document.exitFullscreen();
    restore();
    open.focus();
  });
}
