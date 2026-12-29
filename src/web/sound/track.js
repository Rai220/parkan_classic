// Keep one compressed CD track, letting the browser decode ahead as needed.
// The source is either the file or its address. With an address the music
// starts after the first kilobytes instead of the whole download.
// Route it through the same gain nodes as the AudioBuffer fallback, never
// through a separate output. A late play rejection must not undo a pause.
export function openTrack(context, destination, source, onEnd, onFallback) {
  if (!context.createMediaElementSource || !globalThis.Audio || !globalThis.URL?.createObjectURL) return null;
  let media, node, url, blob;
  try {
    media = new Audio();
    if (!media.canPlayType('audio/ogg; codecs="vorbis"')) return null;
  } catch {
    return null;
  }
  let disposed = false, playing = false, request = 0;
  const voice = {
    set loop(value) { media.loop = value; },
    set offset(value) { media.currentTime = value; },
    resume() {
      if (disposed || playing) return;
      playing = true;
      if (!url) media.preload = 'auto';
      const token = ++request;
      const reject = () => {
        if (!disposed && playing && token === request) fallback();
      };
      try { media.play()?.catch(reject); }
      catch { reject(); }
    },
    pause() {
      if (!playing) return;
      playing = false;
      request++;
      media.pause();
      // Leave the link to the movie or to the archives.
      if (!url) media.preload = 'none';
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      media.onended = media.onerror = null;
      voice.pause();
      node?.disconnect();
      media.removeAttribute('src');
      media.load();
      if (url) URL.revokeObjectURL(url);
      blob = null;
    }
  };
  function fallback() {
    if (disposed) return;
    const data = blob, offset = media.currentTime;
    voice.dispose();
    onFallback(data, offset);
  }
  try {
    node = context.createMediaElementSource(media);
    node.connect(destination);
    if (typeof source !== 'string') {
      blob = new Blob([source], {type: 'audio/ogg'});
      url = URL.createObjectURL(blob);
    }
    media.preload = url ? 'metadata' : 'auto';
    media.onended = () => {
      if (!disposed && media.ended && !media.loop) {
        voice.dispose();
        onEnd();
      }
    };
    media.onerror = fallback;
    media.src = url ?? source;
    return voice;
  } catch {
    voice.dispose();
    return null;
  }
}
