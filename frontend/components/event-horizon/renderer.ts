import { drawOrbit } from './scene';

// Only the visual state and a normalized fraction cross the renderer boundary.
export function startOrbit(canvas: HTMLCanvasElement, compact: boolean) {
  const host = canvas.parentElement!;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return () => {};
  const textures = ['sky', 'halo', 'disk'].map(name => {
    const image = new Image();
    image.src = `/eh-${name}.webp`;
    return image;
  });
  let ready = false, disposed = false, visible = true;
  let frame = 0, last = 0, elapsed = 0, started = 0, state = '';
  let width = 0, height = 0, quality = 1, budget = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0;
  const lowPower = navigator.hardwareConcurrency <= 2;
  const pixelLimit = lowPower ? 540000 : 2200000;
  const hero = host.closest<HTMLElement>('.eh-scene');
  const buttons = hero?.querySelectorAll<HTMLElement>('.eh-actions a');

  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(pixelLimit / Math.max(1, width * height))) * quality;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }
  function pointer(event: PointerEvent) {
    if (!visible || event.pointerType !== 'mouse') return;
    targetX = event.clientX / innerWidth - .5;
    targetY = event.clientY / innerHeight - .5;
    buttons?.forEach(button => {
      const box = button.getBoundingClientRect();
      const dx = event.clientX - box.left - box.width / 2;
      const dy = event.clientY - box.top - box.height / 2;
      const pull = Math.abs(dx) < box.width * .56 && Math.abs(dy) < box.height ? .09 : 0;
      button.style.translate = pull ? `${dx * pull}px ${dy * pull}px` : '';
    });
  }
  function reset() {
    targetX = targetY = 0;
    buttons?.forEach(button => { button.style.translate = ''; });
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const interval = lowPower || compact || width < 800 || quality < .8 ? 1000 / 30 : 1000 / 60;
    const delta = last ? now - last : interval;
    if (delta < interval - 1 || !width || !height) return;
    last = now;
    elapsed += Math.min(delta, 100) / 1000;
    // Reduce both the pixel and particle cost after sustained missed frames.
    budget = Math.max(0, budget + (delta > interval * 1.65 ? 2 : -1));
    if (budget > 45) {
      budget = 0;
      if (quality < .55) {
        ready = false;
        suspend();
        delete canvas.dataset.ready;
        return;
      }
      quality *= .72;
      resize();
    }
    x += (targetX - x) * .08;
    y += (targetY - y) * .08;
    const next = host.dataset.motion || 'idle';
    if (state !== next) { state = next; started = elapsed; }
    ctx!.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    drawOrbit(ctx!, textures, {
      width, height, compact, quality: lowPower ? quality * .7 : quality, x, y, state, time: elapsed,
      age: elapsed - started, progress: Number(host.dataset.progress),
    });
    if (!canvas.dataset.ready) canvas.dataset.ready = 'true';
  }
  function suspend() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    reset();
  }
  function sync() {
    if (!visible || document.hidden || disposed || !ready) suspend();
    else if (!frame) frame = requestAnimationFrame(tick);
  }
  const size = new ResizeObserver(resize);
  size.observe(host);
  const viewport = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  viewport?.observe(host);
  if (!compact) {
    window.addEventListener('pointermove', pointer, { passive: true });
    document.addEventListener('pointerleave', reset);
  }
  document.addEventListener('visibilitychange', sync);
  Promise.all(textures.map(image => image.decode())).then(() => {
    if (disposed) return;
    ready = true;
    resize();
    sync();
  }).catch(() => { /* CSS poster stays visible when a texture cannot load. */ });
  return () => {
    disposed = true;
    suspend();
    size.disconnect();
    viewport?.disconnect();
    window.removeEventListener('pointermove', pointer);
    document.removeEventListener('pointerleave', reset);
    document.removeEventListener('visibilitychange', sync);
    delete canvas.dataset.ready;
  };
}
