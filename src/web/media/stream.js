// Each part is a complete H.264/AAC fragment. Part zero includes the MP4
// initialization segment so a single request is enough to start playback.
const AHEAD = 4, STALL_MS = 20000;

export class StreamMovies {
  constructor({canvas, video, films, chunk, volume = .72, onError = console.warn}) {
    this.video = video;
    this.films = films;
    this.chunk = chunk;
    this.onError = onError;
    this.active = null;
    this.paused = false;
    canvas.style.background = "black";
    video.playsInline = true;
    video.hidden = true;
    this.setVolume(volume);
  }

  get playing() { return this.active !== null; }
  get name() { return this.active?.name ?? ""; }

  setVolume(v) {
    this.volume = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
    // Keep AAC and video on the same media clock even if Web Audio is suspended.
    this.video.volume = this.volume;
    this.video.muted = !this.volume;
  }

  play(path) {
    this.stop();
    const name = String(path).replaceAll("\\", "/").split("/").pop().toUpperCase().replace(/\.NAV$/, "");
    const film = this.films[name], v = this.video;
    return new Promise(resolve => {
      const s = this.active = {name, film, resolve, events: new AbortController(), next: 0, attempt: 0};
      const listen = (el, type, fn) => el.addEventListener(type, fn, {signal: s.events.signal});
      const fail = err => this.finish(s, true, err);
      const pump = () => this.pump(s);
      try {
        if (!film?.parts?.length) throw Error("Нет видео " + name);
        v.style.top = film.height === 248 ? "62px" : "0px";
        v.style.height = film.height + "px";
        v.muted = !this.volume;
        v.hidden = false;
        listen(v, "error", () => fail(Error(name + ": " + (v.error?.message || "ошибка декодирования"))));
        listen(v, "ended", () => this.finish(s, false));
        listen(v, "loadeddata", () => { s.clip = film; });
        listen(v, "timeupdate", () => {
          if (s.time !== v.currentTime) {
            s.time = v.currentTime;
            this.watch(s);
          }
          pump();
        });
        this.watch(s);
        const Source = [globalThis.MediaSource, globalThis.ManagedMediaSource]
          .find(type => type?.isTypeSupported(film.codec));
        if (Source) {
          const source = s.source = new Source();
          if (Source === globalThis.ManagedMediaSource) {
            // Required on iOS when no AirPlay fallback URL is present.
            v.disableRemotePlayback = true;
            listen(source, "startstreaming", pump);
          }
          listen(source, "sourceopen", () => {
            if (s.buffer) return;
            try {
              const buffer = s.buffer = source.addSourceBuffer(film.codec);
              listen(buffer, "error", () => fail(Error("Повреждено видео " + name)));
              listen(buffer, "updateend", pump);
              pump();
            } catch (err) { fail(err); }
          });
          this.attach(s, source);
        } else {
          if (!v.canPlayType(film.codec)) throw Error("Браузер не поддерживает " + film.codec);
          s.parts = [];
          pump();
        }
      } catch (err) { fail(err); }
    });
  }

  watch(s) {
    // Failed media pipelines don't always emit an error. Allow the game to
    // continue if the browser stops making progress during loading or playback.
    clearTimeout(s.timer);
    if (!this.paused) s.timer = setTimeout(() => {
      this.finish(s, true, Error("Не удалось дождаться видео " + s.name));
    }, STALL_MS);
  }

  attach(s, media) {
    this.video.src = s.url = URL.createObjectURL(media);
    if (!this.paused) this.start(s);
  }

  async start(s) {
    const attempt = ++s.attempt;
    try {
      await this.video.play();
    } catch (err) {
      if (this.active !== s || s.attempt !== attempt || this.paused) return;
      if (err.name === "NotAllowedError" && !this.video.muted) {
        // An in-game cutscene can start long after the last user gesture.
        this.video.muted = true;
        const restore = () => { this.video.muted = !this.volume; };
        for (const type of ["pointerup", "keydown"]) {
          this.video.ownerDocument.addEventListener(type, restore, {once: true, signal: s.events.signal});
        }
        this.start(s);
      } else this.finish(s, true, err);
    }
  }

  async pump(s) {
    if (this.active !== s || this.paused || s.request || s.complete) return;
    const {source, buffer, film} = s;
    try {
      if (source) {
        if (!buffer || buffer.updating || source.readyState !== "open") return;
        if (s.next === film.parts.length) {
          s.complete = true;
          source.endOfStream();
          return;
        }
        const b = buffer.buffered, now = this.video.currentTime;
        if (b.length && b.end(b.length - 1) - now >= AHEAD) return;
        if (source.streaming === false) return;
        if (b.length && now - b.start(0) > 12) {
          buffer.remove(0, now - 6);
          return;
        }
      }
      const request = s.request = new AbortController();
      let bytes;
      try {
        bytes = await this.chunk(film.parts[s.next], request.signal);
      } catch (err) {
        if (request.signal.aborted) return;
        throw err;
      }
      if (request.signal.aborted) return;
      s.request = null;
      if (!bytes?.byteLength) throw Error("Пустой фрагмент видео " + s.name);
      this.watch(s);
      ++s.next;
      if (buffer) {
        buffer.appendBuffer(bytes); // updateend triggers the next check
      } else {
        // Without MSE, collect only the selected film, one request at a time.
        s.parts.push(bytes);
        if (s.next === film.parts.length) {
          s.complete = true;
          this.attach(s, new Blob(s.parts, {type: "video/mp4"}));
          s.parts = null;
        } else this.pump(s);
      }
    } catch (err) { this.finish(s, true, err); }
  }

  pause(paused = true) {
    if (this.paused === !!paused) return;
    this.paused = !!paused;
    const s = this.active;
    if (!s) return;
    this.watch(s);
    if (this.paused) {
      s.request?.abort();
      s.request = null;
      this.video.pause();
    } else {
      if (s.url) this.start(s);
      this.pump(s);
    }
  }

  skip() { if (this.active) this.finish(this.active, true); }
  stop() { this.skip(); }

  finish(s, skipped, error) {
    if (this.active !== s) return;
    this.active = null;
    clearTimeout(s.timer);
    s.events.abort();
    s.request?.abort();
    const v = this.video;
    v.pause();
    v.hidden = true;
    v.removeAttribute("src");
    v.load();
    if (s.url) URL.revokeObjectURL(s.url);
    s.resolve(skipped);
    if (error) this.onError(error);
  }
}
