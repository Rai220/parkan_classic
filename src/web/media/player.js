// Parkan NAV32 playback. The game supplies its own NAV files via read(path).
// nav.wasm has no imports and decodes one packet at a time (IV32 or RLE8).
const WIDTH = 640, HEIGHT = 480, PCM_HZ = 22050, BYTE_RATE = PCM_HZ * 4;
const clampVolume = v => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
const check = (value, what) => { if (!value) throw Error("NAV: " + what); };

async function compileDecoder(source) {
  const data = await (typeof source === "function" ? source() : source);
  if (data instanceof WebAssembly.Module) return data;
  if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) return WebAssembly.compile(data);
  const res = await fetch(data ?? new URL("./nav.wasm", import.meta.url));
  if (!res.ok) throw Error("NAV: декодер недоступен (" + res.status + ")");
  // arrayBuffer also works on static hosts not configured for application/wasm.
  return WebAssembly.compile(await res.arrayBuffer());
}

export class NavClip {
  constructor(input, decoder, headerOnly = false) {
    const data = input instanceof Uint8Array ? input : new Uint8Array(input);
    const info = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const uint = at => info.getUint32(at, true);
    check(data.length >= 100 && data.length <= 64 * 1024 ** 2 && uint(0) === 0x6976614e, "неверный заголовок Navi");
    this.height = uint(36);
    this.width = uint(32);
    this.count = uint(72);
    this.block = uint(8);
    this.decoded = 0;
    check(this.width === WIDTH && (this.height === 248 || this.height === HEIGHT), "неверные размеры");
    check(this.count === uint(16) + 1 && this.count <= 4096, "ошибка числа кадров");
    check(uint(80) === 0x20001 && uint(84) === PCM_HZ && uint(88) === BYTE_RATE && uint(92) === 0x100004, "неизвестная звуковая дорожка");
    check((uint(68) === 100 && this.block === 8820) || (uint(68) === 71 && this.block === 6264), "неверный такт");
    const codec = String.fromCharCode(...data.subarray(20, 24));
    const indexed = codec === "mrle";
    check((indexed && uint(60) === 256) || (codec === "iv32" && uint(60) === 0), "неизвестный кодек");
    const table = 100 + uint(60) * 4;
    let end = table + 20 * this.count;
    // A streamed clip starts with the complete original NAV index. Its
    // physical spans still describe the original on-disk order.
    const limit = headerOnly ? 64 * 1024 ** 2 : data.length;
    this.pcmLength = uint(12);
    check((headerOnly ? end === data.length : end < data.length) &&
      this.pcmLength > 0 && this.pcmLength <= limit - end, "повреждённая таблица");
    this.pcm = headerOnly ? null : new Uint8Array(this.pcmLength);
    this.sizes = headerOnly ? [] : null;
    this.packets = [];
    const spans = [];
    let audio = 0, capacity = 1024;
    for (let i = 0; i < this.count; ++i) {
      const row = table + 20 * i;
      const a = uint(row), v = uint(row + 4), flags = uint(row + 8);
      const nv = uint(row + 12), na = uint(row + 16);
      check((flags & 1) && nv && !!(flags & 2) === !!na && !(na & 3), "ошибка пакета " + i);
      check(v + nv <= limit && a + na <= limit && audio + na <= this.pcmLength, "пакет вне файла");
      spans.push([v, v + nv]);
      capacity = Math.max(capacity, nv);
      if (headerOnly) this.sizes.push([nv,na]);
      else this.packets.push(data.subarray(v, v + nv));
      if (na) {
        spans.push([a, a + na]);
        if (!headerOnly) this.pcm.set(data.subarray(a, a + na), audio);
        audio += na;
      }
    }
    // The table, not the physical layout, determines stereo PCM presentation order.
    for (const [start, stop] of spans.sort((a, b) => a[0] - b[0])) {
      check(start === end, "перекрытие или пропуск данных");
      end = stop;
    }
    check((headerOnly || end === data.length) && audio === this.pcmLength, "неполные данные");
    this.engine = new WebAssembly.Instance(decoder).exports;
    this.input = this.engine.prepare(this.height, capacity, +indexed);
    check(this.input !== 0, "недопустимый размер видеопакета");
    if (indexed) {
      new Uint8Array(this.engine.memory.buffer, this.input, 1024).set(data.subarray(100, 1124));
      this.engine.set_palette();
    }
  }

  audioBuffer(context, pcm = this.pcm) {
    const count = pcm.byteLength / 4;
    const stereo = context.createBuffer(2, count, PCM_HZ);
    const src = new DataView(pcm.buffer,pcm.byteOffset,pcm.byteLength);
    const left = stereo.getChannelData(0), right = stereo.getChannelData(1);
    for (let i = 0; i < count; ++i) {
      left[i] = src.getInt16(i * 4, true) / 32768;
      right[i] = src.getInt16(i * 4 + 2, true) / 32768;
    }
    return stereo;
  }

  // Original NAV32 uses whole audio blocks, including 6264-byte text intervals.
  // At the final half-block it advances to the last frame, even for short TOFF audio.
  frameAt(seconds) {
    const cursor = Math.max(0, Math.floor(seconds * BYTE_RATE + 1e-7));
    if (cursor >= this.pcmLength - this.block / 2) return this.count - 1;
    return Math.min(this.count - 1, Math.floor(cursor / this.block));
  }

  // The returned RGBA view is valid until the next packet is decoded.
  next() {
    const pkt = this.packets[this.decoded];
    check(pkt, "кадры закончились");
    const { memory, decode } = this.engine;
    new Uint8Array(memory.buffer, this.input, pkt.length).set(pkt);
    const output = decode(pkt.length);
    check(output !== 0, "ошибка декодирования кадра " + this.decoded);
    if (this.sizes) this.packets[this.decoded] = null;
    ++this.decoded;
    return new Uint8ClampedArray(memory.buffer, output, this.width * this.height * 4);
  }
}

export class Movies {
  constructor({canvas, read, context = null, decoder, volume = 0.72}) {
    this.canvas = canvas;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.draw = canvas.getContext("2d", {alpha: true});
    this.read = read;
    this.context = null;
    this.decoder = decoder;
    this.active = null;
    this.paused = false;
    this.volume = volume;
    this.attach(context);
  }
  // The page can create the player before a click unlocks its sound.
  attach(context) {
    if (!context || this.context) return;
    this.context = context;
    this.gain = context.createGain();
    this.gain.connect(context.destination);
    this.setVolume(this.volume);
  }

  get playing() { return this.active !== null; }
  get name() { return this.active?.name ?? ""; }
  setVolume(volume) {
    this.volume = clampVolume(volume);
    if (this.gain) this.gain.gain.value = this.volume;
  }
  preload() {
    return this.module ??= compileDecoder(this.decoder).catch(error => {
      this.module = null;
      throw error;
    });
  }

  play(name) {
    const id = String(name).replaceAll("\\", "/").split("/").pop().toUpperCase().replace(/\.NAV$/, "");
    if (!/^[A-Z0-9_]+$/.test(id)) return Promise.reject(Error("Недопустимое имя видео"));
    this.stop();
    return new Promise((resolve, reject) => {
      const s = {name:id, resolve, reject, offset:0, started:null, source:null, raf:null};
      this.active = s;
      Promise.all([Promise.resolve().then(() => this.read("MUSIC/" + id + ".NAV")), this.preload()])
        .then(([bytes, decoder]) => {
          if (this.active !== s) return;
          s.clip = new NavClip(bytes, decoder);
          if (this.context && this.context.state !== "closed") s.audio = s.clip.audioBuffer(this.context);
          s.image = this.draw.createImageData(WIDTH, s.clip.height);
          s.top = s.clip.height === 248 ? 62 : 0;
          this.onFormat?.(s.clip.height);
          this.draw.clearRect(0, 0, WIDTH, HEIGHT);
          this.paint(s, s.clip.next());
          if (!this.paused) this.start(s);
        })
        .catch(error => this.finish(s, true, error));
    });
  }

  paint(s, pixels) {
    s.image.data.set(pixels);
    this.draw.putImageData(s.image, 0, s.top);
  }
  now(s) { return s.source ? this.context.currentTime : performance.now() / 1000; }

  start(s) {
    if (s.audio && this.context.state === "running" && s.offset < s.audio.duration) {
      const source = this.context.createBufferSource();
      source.buffer = s.audio;
      source.connect(this.gain);
      s.source = source;
      s.started = this.context.currentTime;
      source.start(s.started, s.offset);
    } else {
      // Autoplay may block Web Audio until a gesture. Continue the film
      // and attach sound at the current position as soon as it is unlocked.
      s.started = performance.now() / 1000;
    }
    s.raf = requestAnimationFrame(() => this.update(s));
  }

  update(s) {
    if (this.active !== s || this.paused) return;
    try {
      const elapsed = s.offset + Math.max(0, this.now(s) - s.started);
      if (!s.source && s.audio && this.context.state === "running" && elapsed < s.audio.duration) {
        s.offset = elapsed;
        this.start(s);
        return;
      }
      const wanted = s.clip.frameAt(elapsed);
      // IV32 and RLE8 both depend on previous frames. Bound catch-up work
      // per callback so skipping is still responsive on a slower device.
      let pixels;
      const until = performance.now() + 9;
      while (s.clip.decoded <= wanted) {
        pixels = s.clip.next();
        if (performance.now() >= until) break;
      }
      if (pixels) this.paint(s, pixels);
      if (s.clip.decoded === s.clip.count && !pixels) {
        this.finish(s, false);
      } else {
        s.raf = requestAnimationFrame(() => this.update(s));
      }
    } catch (error) { this.finish(s, true, error); }
  }

  halt(s) {
    if (s.raf !== null) cancelAnimationFrame(s.raf);
    s.raf = null;
    if (s.started !== null) s.offset += Math.max(0, this.now(s) - s.started);
    s.started = null;
    if (s.source) {
      s.source.stop();
      s.source.disconnect();
      s.source = null;
    }
  }

  pause(paused = true) {
    if (this.paused === !!paused) return;
    this.paused = !!paused;
    const s = this.active;
    if (!s?.clip) return;
    if (this.paused) this.halt(s);
    else this.start(s);
  }
  skip() { if (this.active) this.finish(this.active, true); }
  stop() { this.skip(); }
  finish(s, skipped, error) {
    if (this.active !== s) return;
    this.active = null;
    this.halt(s);
    this.draw.clearRect(0, 0, WIDTH, HEIGHT);
    if (error) s.reject(error);
    else s.resolve(skipped);
  }
}
