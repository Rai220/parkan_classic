//! Browser implementation of the shared PARKAN and WALK3D sound wrappers.
//! Guest-visible handles/pool indices remain in the VM. The browser receives
//! sample bytes once and is then driven by small voice control messages.
use super::{Game, music::now};
use anyhow::{Context, Result, bail, ensure};
use std::collections::HashMap;

#[cfg(target_arch = "wasm32")]
#[link(wasm_import_module = "env")]
unsafe extern "C" {
    fn pk_audio_sample(id: u32, pcm: *const u8, size: u32, hz: u32, bits: u32);
    fn pk_audio_voice(op: u32, id: u32, index: u32, flag: u32, hz: u32, left: f32, right: f32);
}

const PLAY: u32 = 1;
const CHANGE: u32 = 2;
const STOP: u32 = 3;
const RELEASE: u32 = 4;
const PAUSE: u32 = 5;
const RESET: u32 = 6;
const MUTE: u32 = 7;

fn signal(op: u32, id: u32, index: usize, flag: bool, v: Voice) {
    #[cfg(target_arch = "wasm32")]
    unsafe {
        pk_audio_voice(
            op,
            id,
            index as u32,
            u32::from(flag),
            v.rate,
            v.left,
            v.right,
        );
    }
    #[cfg(not(target_arch = "wasm32"))]
    let _ = (op, id, index, flag, v);
}
fn control(op: u32, id: u32, flag: bool) {
    signal(op, id, 0, flag, Voice::default());
}

#[derive(Clone, Copy, Default)]
struct Voice {
    playing: bool,
    looping: bool,
    rate: u32,
    left: f32,
    right: f32,
    last: f64,
    position: f64,
}

impl Voice {
    fn advance(&mut self, at: f64, frames: usize) {
        if self.playing {
            self.position += (at - self.last).max(0.) * f64::from(self.rate) / 1_000.;
            if self.position >= frames as f64 {
                if self.looping {
                    self.position %= frames as f64;
                } else {
                    self.playing = false;
                    self.position = 0.;
                }
            }
        }
        self.last = at;
    }
    fn settings(&mut self, pan: i32, volume: i32, hz: u32, original_hz: u32) {
        // DirectSound uses hundredths of a decibel, not linear panning.
        let db = |v: i32| {
            if v <= -10_000 {
                0.
            } else {
                10f32.powf(v as f32 / 2000.)
            }
        };
        let pan = pan.clamp(-10_000, 10_000);
        let gain = db(volume.min(0));
        self.left = gain * db(-pan.max(0));
        self.right = gain * db(pan.min(0));
        self.rate = match hz {
            0 => original_hz,
            100..=100_000 => hz,
            _ => self.rate,
        };
    }
}

struct Sample {
    voices: Vec<Voice>,
    current: usize,
    offset: usize,
    size: usize,
    bits: u32,
    source_hz: u32,
    frames: usize,
}

impl Sample {
    fn parse(bytes: &[u8], copies: u32) -> Result<Self> {
        ensure!(
            bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WAVE",
            "missing RIFF/WAVE"
        );
        let mut pos = 12;
        let mut fmt = None;
        let mut data = None;
        while pos + 8 <= bytes.len() {
            let name = &bytes[pos..pos + 4];
            let size = u32::from_le_bytes(bytes[pos + 4..pos + 8].try_into()?) as usize;
            pos += 8;
            let end = pos.checked_add(size).context("chunk too large")?;
            let chunk = bytes.get(pos..end).context("incomplete RIFF chunk")?;
            if fmt.is_none() && name == b"fmt " {
                fmt = Some(chunk);
            }
            if data.is_none() && name == b"data" {
                data = Some((pos, size));
            }
            if fmt.is_some() && data.is_some() {
                break;
            }
            pos = end + (size & 1);
        }
        let fmt = fmt.context("missing wave format")?;
        let (offset, size) = data.context("missing wave data")?;
        ensure!(
            fmt.len() >= 16 && fmt[..4] == [1, 0, 1, 0],
            "expected mono PCM"
        );
        let source_hz = u32::from_le_bytes(fmt[4..8].try_into()?);
        let bits = u32::from(u16::from_le_bytes(fmt[14..16].try_into()?));
        ensure!(
            (100..=100_000).contains(&source_hz) && matches!(bits, 8 | 16),
            "unsupported PCM"
        );
        let frames = size / (bits as usize / 8);
        let copies = (copies as i32).max(1) as usize;
        ensure!(frames > 0 && copies <= 256, "invalid DirectSound pool");
        let voice = Voice {
            rate: source_hz,
            left: 1.,
            right: 1.,
            ..Voice::default()
        };
        Ok(Self {
            voices: vec![voice; copies],
            current: 0,
            offset,
            size,
            bits,
            source_hz,
            frames,
        })
    }
    fn register(&self, id: u32, bytes: &[u8]) {
        let chunk = &bytes[self.offset..self.offset + self.size];
        // The import copies the borrowed PCM synchronously. The caller can
        // free its source waveform before beginning playback.
        #[cfg(target_arch = "wasm32")]
        unsafe {
            pk_audio_sample(
                id,
                chunk.as_ptr(),
                self.size as u32,
                self.source_hz,
                self.bits,
            );
        }
        #[cfg(not(target_arch = "wasm32"))]
        let _ = (id, chunk, self.bits);
    }
    fn play(&mut self, id: u32, looping: bool, at: f64) -> bool {
        if looping && self.voices.len() != 1 {
            return false;
        }
        self.voices[self.current].advance(at, self.frames);
        if self.voices[self.current].playing {
            if self.voices.len() == 1 {
                return false;
            }
            self.current = (self.current + 1) % self.voices.len();
        }
        let v = &mut self.voices[self.current];
        v.looping = looping;
        v.playing = true;
        v.last = at;
        v.position = 0.;
        signal(PLAY, id, self.current, looping, *v);
        true
    }
    fn change(&mut self, id: u32, pan: i32, volume: i32, hz: u32, at: f64) {
        let v = &mut self.voices[self.current];
        v.advance(at, self.frames);
        let old = (v.rate, v.left, v.right);
        v.settings(pan, volume, hz, self.source_hz);
        if v.playing && old != (v.rate, v.left, v.right) {
            signal(CHANGE, id, self.current, false, *v);
        }
    }
}

#[derive(Default)]
pub struct Effects {
    sounds: HashMap<u32, Sample>,
    pause_at: Option<f64>,
    paused_for: f64,
    muted: bool,
}
impl Effects {
    fn time(&self) -> f64 {
        self.pause_at.unwrap_or_else(now) - self.paused_for
    }
    // Used by hosts that keep stepping the VM during a UI pause.
    #[allow(dead_code)]
    pub fn pause(&mut self, paused: bool) {
        if paused == self.pause_at.is_some() {
            return;
        }
        if let Some(t) = self.pause_at.take() {
            self.paused_for += (now() - t).max(0.);
        } else {
            self.pause_at = Some(now());
        }
        control(PAUSE, 0, paused);
    }
}
impl Drop for Effects {
    fn drop(&mut self) {
        if !self.sounds.is_empty() || self.pause_at.is_some() || self.muted {
            control(RESET, 0, false);
        }
    }
}
impl Game {
    pub(super) fn effects(&mut self, name: &str, a: [u32; 12]) -> Result<(u32, u32)> {
        let [x, y, z, w, ..] = a;
        if self.effects.muted != self.music.muted {
            self.effects.muted = self.music.muted;
            control(MUTE, 0, self.effects.muted);
        }
        let value = match name {
            "sound_init" => {
                self.put(x, 0x1230)?;
                1
            }
            "sound_device" => 1,
            "sound_sample" => {
                if w == 0 || self.get(w)? != u32::from_le_bytes(*b"RIFF") {
                    return Ok((0, 0));
                }
                let Some(len) = self
                    .get(w + 4)?
                    .checked_add(8)
                    .filter(|&n| n <= 16 * 1024 * 1024)
                else {
                    return Ok((0, 0));
                };
                let bytes = self.read(w, len as usize)?;
                let Ok(sample) = Sample::parse(&bytes, z) else {
                    return Ok((0, 0));
                };
                let copies = sample.voices.len() as u32;
                let id = self.alloc(16 + 4 * copies)?;
                self.put(id, w + sample.offset as u32)?;
                self.put(id + 4, sample.size as u32)?;
                self.put(id + 8, copies)?;
                sample.register(id, &bytes);
                self.effects.sounds.insert(id, sample);
                id
            }
            "sound_play" => {
                let time = self.effects.time();
                let Some(sample) = self.effects.sounds.get_mut(&x) else {
                    return Ok((0, 0));
                };
                let started = sample.play(x, y & 1 != 0, time);
                let current = sample.current as u32;
                self.put(x + 12, current)?;
                u32::from(started)
            }
            "sound_pan" => {
                let time = self.effects.time();
                if let Some(sample) = self.effects.sounds.get_mut(&x) {
                    sample.change(x, y as i32, z as i32, w, time);
                }
                0
            }
            "sound_stop" => {
                if let Some(sample) = self.effects.sounds.get_mut(&x) {
                    for voice in &mut sample.voices {
                        voice.playing = false;
                        voice.position = 0.;
                    }
                    control(STOP, x, false);
                    1
                } else {
                    0
                }
            }
            "sound_release" => {
                if self.effects.sounds.remove(&x).is_some() {
                    control(RELEASE, x, false);
                    self.free(x);
                }
                0
            }
            "sound_shutdown" => 0,
            _ => bail!("unknown DirectSound helper {name}"),
        };
        Ok((0, value))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn impulse(copies: u32) -> Sample {
        let bytes=b"RIFF(\0\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x44\xac\0\0\x88\x58\x01\0\x02\0\x10\0data\x04\0\0\0\x10\x27\xf0\xd8";
        Sample::parse(bytes, copies).unwrap()
    }
    #[test]
    fn mono_pan_rate_and_overlap() {
        let mut s = impulse(1);
        s.change(1, 10000, -2000, 22050, 0.);
        assert_eq!((s.voices[0].left, s.voices[0].right), (0., 0.1));
        assert!(s.play(1, false, 0.));
        assert!(!s.play(1, false, 0.07));
        assert!(s.play(1, true, 0.1));
        assert!(!s.play(1, true, 1000.));
        let mut t = impulse(2);
        assert!(!t.play(2, true, 0.));
        assert!(t.play(2, false, 0.));
        assert!(t.play(2, false, 0.));
        assert_eq!(t.current, 1);
        assert!(t.play(2, false, 0.1));
        assert_eq!(t.current, 1);
    }
}
