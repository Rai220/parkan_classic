import {openTrack} from './track.js';

// Main-thread Web Audio backend. All audio originates in the local GOG
// installation. The context is owned by the host and shared with NAV video.
const PLAY = 1, CHANGE = 2, STOP = 3, RELEASE = 4, PAUSE = 5, RESET = 6, MUTE = 7;
const LOOP = 1, RESTART = 2, PAUSED = 4, MUTED = 8;

// An AudioBufferSourceNode can start only once. Keep its position independent
// of the node so a pause does not restart voices, loops or the music track.
class Voice {
  constructor(ctx, buffer, destination, onEnd, stereo = false) {
    this.ctx = ctx;
    this.buffer = buffer;
    this.destination = destination;
    this.onEnd = onEnd;
    this.source = null;
    this.at = 0;
    this.offset = 0;
    this.rate = 1;
    this.loop = false;
    if (!stereo) {
      this.left = ctx.createGain();
      this.right = ctx.createGain();
      this.left.connect(destination, 0, 0);
      this.right.connect(destination, 0, 1);
    }
  }

  advance() {
    if (this.source) {
      const now = this.ctx.currentTime;
      this.offset += Math.max(0, now - this.at) * this.rate;
      if (this.loop) this.offset %= this.buffer.duration;
      this.at = now;
    }
  }

  settings({hz, left, right}) {
    this.advance();
    this.rate = hz / this.buffer.sampleRate;
    if (this.source) this.source.playbackRate.value = this.rate;
    this.left.gain.value = left;
    this.right.gain.value = right;
  }

  resume() {
    if (this.source) return;
    if (this.offset >= this.buffer.duration) {
      this.dispose();
      this.onEnd();
      return;
    }
    const s = this.ctx.createBufferSource();
    s.buffer = this.buffer;
    s.loop = this.loop;
    s.playbackRate.value = this.rate;
    if (this.left) {
      s.connect(this.left);
      s.connect(this.right);
    } else {
      s.connect(this.destination);
    }
    this.source = s;
    s.onended = () => {
      if (this.source !== s) return;
      this.source = null;
      s.disconnect();
      this.dispose();
      this.onEnd();
    };
    this.at = this.ctx.currentTime;
    s.start(this.at, this.offset);
  }

  pause() {
    this.advance();
    const s = this.source;
    if (s) {
      this.source = null;
      s.onended = null;
      s.stop();
      s.disconnect();
    }
  }

  dispose() {
    this.pause();
    this.left?.disconnect();
    this.right?.disconnect();
  }
}

function decodeSample(context, {pcm, hz, bits}) {
  const bytes = pcm instanceof Uint8Array ? pcm : new Uint8Array(pcm);
  const frames = Math.floor(bytes.byteLength * 8 / bits);
  if (!frames || (bits !== 8 && bits !== 16)) throw new Error("Bad Parkan PCM");
  // Storing at 44.1 kHz also accommodates legacy rates outside the
  // AudioBuffer limit. Voice.settings sets the original playback speed.
  const buffer = context.createBuffer(1, frames, 44100);
  const dst = buffer.getChannelData(0);
  if (bits === 8) {
    for (let i = 0; i < frames; i++) dst[i] = (bytes[i] - 128) / 128;
  } else {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0; i < frames; i++) dst[i] = view.getInt16(2 * i, true) / 32768;
  }
  return buffer;
}

export class GameAudio {
  constructor({context, read, link = () => '', onError = (err) => console.warn("Parkan audio", err)}) {
    this.context = context;
    this.read = read;
    this.link = link;
    this.onError = onError;
    this.samples = new Map();
    this.track = null;
    this.paused = false;
    this.fxPaused = false;
    this.cdTask = Promise.resolve();
    if (!context) return;
    this.master = context.createGain();
    this.music = context.createGain();
    this.effects = context.createGain();
    this.stereo = context.createChannelMerger(2);
    this.stereo.connect(this.effects);
    this.effects.connect(this.master);
    this.music.connect(this.master);
    this.master.connect(context.destination);
  }

  handle(msg) {
    if (!this.context || msg?.type !== "audio") return;
    try {
      if (msg.op === "sample") {
        this.release(msg.id);
        this.samples.set(msg.id, {buffer: decodeSample(this.context, msg), voices: new Map()});
      } else if (msg.op === "voice") {
        this.voice(msg);
      } else if (msg.op === "cd") {
        return this.cd(msg.track, msg.flags);
      }
    } catch (error) {
      this.onError(error);
    }
  }

  release(id, remove = true) {
    const sample = this.samples.get(id);
    if (!sample) return;
    for (const v of sample.voices.values()) v.dispose();
    sample.voices.clear();
    if (remove) this.samples.delete(id);
  }

  resetEffects() {
    for (const id of this.samples.keys()) this.release(id);
    this.fxPaused = false;
    if (this.effects) this.effects.gain.value = 1;
  }

  voice(msg) {
    const {code, id, index, flag} = msg;
    if (code === RESET) return this.resetEffects();
    if (code === PAUSE) {
      this.fxPaused = !!flag;
      return this.syncPause();
    }
    if (code === MUTE) {
      this.effects.gain.value = flag ? 0 : 1;
      return;
    }
    if (code === RELEASE || code === STOP) return this.release(id, code === RELEASE);
    const sample = this.samples.get(id);
    if (!sample) return;
    const old = sample.voices.get(index);
    if (code === CHANGE) return old?.settings(msg);
    if (code !== PLAY) return;
    old?.dispose();
    const v = new Voice(this.context, sample.buffer, this.stereo, () => {
      if (sample.voices.get(index) === v) sample.voices.delete(index);
    });
    sample.voices.set(index, v);
    v.loop = !!flag;
    v.settings(msg);
    if (!this.paused && !this.fxPaused) v.resume();
  }

  trackError(state, err) {
    if (this.track !== state) return;
    state.voice?.dispose();
    this.track = null;
    this.onError(err);
  }

  attachTrack(state, voice) {
    state.voice = voice;
    voice.loop = !!(state.flags & LOOP);
    this.syncMusic();
  }

  // Preserve the original Web Audio path for browser/codec restrictions.
  async bufferedTrack(state, data) {
    if (this.track !== state) return;
    const buffer = await this.context.decodeAudioData(data);
    if (this.track !== state) return;
    const voice = new Voice(this.context, buffer, this.music, () => {
      if (this.track === state) this.track = null;
    }, true);
    voice.offset = state.offset;
    this.attachTrack(state, voice);
  }

  // A late read/decode cannot start a track after a sector change, exit or
  // restart. Serialize decodes to bound memory during rapid track changes.
  cd(track, flags) {
    this.music.gain.value = (flags & MUTED) ? 0 : 1;
    if (!track || track < 2 || track > 7) {
      this.track?.voice?.dispose();
      this.track = null;
      return;
    }
    if (this.track?.id !== track) {
      this.track?.voice?.dispose();
      const state = {id: track, flags, voice: null, offset: 0};
      this.track = state;
      this.cdTask = this.cdTask.then(async () => {
        if (this.track !== state) return;
        const name = "MUSIC/Track" + String(track).padStart(2, "0") + ".ogg";
        const load = async () => {
          const file = await this.read(name);
          if (!file) throw new Error("Missing Ogg track " + track);
          return file instanceof Uint8Array ? file : new Uint8Array(file);
        };
        const source = this.link(name) || await load();
        if (this.track !== state) return;
        const voice = openTrack(this.context, this.music, source, () => {
          if (this.track === state) this.track = null;
        }, (blob, offset) => {
          if (this.track !== state) return;
          state.voice = null;
          state.offset = offset;
          // A blocked play() can arrive well after the initial load. Reuse
          // the compressed Blob so switching paths needs no second request.
          this.cdTask = this.cdTask.then(async () => {
            if (this.track === state) await this.bufferedTrack(state, blob ? await blob.arrayBuffer() : (await load()).buffer);
          }).catch(err => this.trackError(state, err));
        });
        if (voice) this.attachTrack(state, voice);
        // decodeAudioData detaches its input. Leave the file cache intact.
        else await this.bufferedTrack(state, (typeof source === 'string' ? await load() : source.slice()).buffer);
      }).catch(err => this.trackError(state, err));
    } else {
      this.track.flags = flags;
      if (flags & RESTART) this.track.offset = 0;
      const v = this.track.voice;
      if (v) {
        if (flags & RESTART) {
          v.pause();
          v.offset = 0;
        }
        v.loop = !!(flags & LOOP);
        if (v.source) v.source.loop = v.loop;
        this.syncMusic();
      }
    }
    return this.cdTask;
  }

  syncMusic() {
    const cd = this.track;
    if (!cd?.voice) return;
    if (this.paused || (cd.flags & PAUSED)) cd.voice.pause();
    else cd.voice.resume();
  }

  syncPause() {
    this.syncMusic();
    for (const {voices} of this.samples.values()) {
      for (const v of voices.values()) {
        if (this.paused || this.fxPaused) v.pause();
        else v.resume();
      }
    }
  }

  pause(value = true) {
    this.paused = !!value;
    this.syncPause();
  }

  mute(value = true) {
    if (this.master) this.master.gain.value = value ? 0 : 1;
  }

  stop() {
    this.track?.voice?.dispose();
    this.track = null;
    this.resetEffects();
    this.paused = false;
  }

  dispose() {
    this.stop();
    this.stereo?.disconnect();
    this.effects?.disconnect();
    this.music?.disconnect();
    this.master?.disconnect();
  }
}
