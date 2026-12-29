//! MCI CD commands sent by the supplied Parkan release. Timing stays in
//! TMSF, while the window fetches and decodes the user's Ogg tracks.
use std::path::Path;

const MCI_OPEN: u32 = 0x803;
const MCI_CLOSE: u32 = 0x804;
const MCI_PLAY: u32 = 0x806;
const MCI_STOP: u32 = 0x808;
const MCI_PAUSE: u32 = 0x809;
const MCI_SET: u32 = 0x80d;
const MCI_STATUS: u32 = 0x814;
const MCI_RESUME: u32 = 0x855;
const NOTIFY: u32 = 1;
const FROM: u32 = 4;
const TO: u32 = 8;
const MODE_STOP: u32 = 0x20d;
const MODE_PLAY: u32 = 0x20e;
const MODE_PAUSE: u32 = 0x211;
const OUT_OF_RANGE: u32 = 282;
const UNSUPPORTED: u32 = 274;
const TRACK_FRAMES: [u32; 6] = [7180656, 7116564, 8032668, 9800196, 16328760, 5477808];

#[cfg(target_arch = "wasm32")]
#[link(wasm_import_module = "env")]
unsafe extern "C" {
    fn pk_audio_time() -> f64;
    fn pk_audio_cd(track: u32, flags: u32);
}
#[cfg(target_arch = "wasm32")]
pub(super) fn now() -> f64 {
    // No memory is shared or retained by this clock import.
    unsafe { pk_audio_time() }
}
#[cfg(not(target_arch = "wasm32"))]
pub(super) fn now() -> f64 {
    use std::sync::OnceLock;
    use std::time::Instant;
    static START: OnceLock<Instant> = OnceLock::new();
    START.get_or_init(Instant::now).elapsed().as_secs_f64() * 1000.
}

#[derive(Default)]
pub struct Music {
    track: u32,
    looping: bool,
    game_paused: bool,
    host_paused: bool,
    pub muted: bool,
    last: Option<(u32, u32)>,
    position_ms: f64,
    last_ms: f64,
}
impl Music {
    pub fn new(_root: &Path) -> Self {
        Self::default()
    }

    fn publish(&mut self, restart: bool) {
        let flags = u32::from(self.looping)
            | (u32::from(self.host_paused || self.game_paused) << 2)
            | (u32::from(self.muted) << 3);
        if restart || self.last != Some((self.track, flags)) {
            self.last = Some((self.track, flags));
            #[cfg(target_arch = "wasm32")]
            unsafe {
                pk_audio_cd(self.track, flags | (u32::from(restart) << 1));
            }
        }
    }
    fn stop(&mut self) {
        self.track = 0;
        self.looping = false;
        self.game_paused = false;
        self.position_ms = 0.;
        self.publish(false);
    }
    fn update(&mut self, instant: f64) {
        if self.track != 0 && !self.host_paused && !self.game_paused {
            self.position_ms += (instant - self.last_ms).max(0.);
            let duration = f64::from(TRACK_FRAMES[self.track as usize - 2]) / 44.1;
            if self.position_ms >= duration {
                if self.looping {
                    self.position_ms %= duration;
                } else {
                    self.stop();
                }
            }
        }
        self.last_ms = instant;
    }
    fn play(&mut self, flags: u32, p: &[u32; 8]) -> u32 {
        // 0041ef10 sends FROM|TO for 2..6, FROM for 7, TO for resume.
        let from = flags & FROM != 0;
        let to = p[2] & 255;
        let track = if from {
            p[1] & 255
        } else if self.track != 0 {
            self.track
        } else if flags & TO != 0 {
            to.saturating_sub(1)
        } else {
            return 0;
        };
        if !(2..=7).contains(&track) || (flags & TO != 0 && to != track + 1) {
            return OUT_OF_RANGE;
        }
        let restart = from || self.track != track;
        if restart {
            self.position_ms = 0.;
        }
        self.track = track;
        self.game_paused = false;
        self.looping = flags & NOTIFY != 0;
        self.publish(restart);
        0
    }
    pub fn command(&mut self, code: u32, flags: u32, params: &mut [u32; 8]) -> u32 {
        self.update(now());
        match code {
            MCI_OPEN => {
                self.stop();
                params[1] = 1;
            }
            MCI_CLOSE | MCI_STOP => self.stop(),
            MCI_SET if params[1] == 10 => {}
            MCI_PLAY => return self.play(flags, params),
            MCI_PAUSE | MCI_RESUME => {
                self.game_paused = code == MCI_PAUSE;
                self.publish(false);
            }
            MCI_STATUS => {
                params[1] = match params[2] {
                    2 => {
                        let frames = (self.position_ms * 0.075) as u32;
                        self.track
                            | ((frames / 4500) << 8)
                            | ((frames / 75 % 60) << 16)
                            | ((frames % 75) << 24)
                    }
                    3 => 7, // Track 1 contains the game.
                    4 if self.track == 0 => MODE_STOP,
                    4 if self.game_paused || self.host_paused => MODE_PAUSE,
                    4 => MODE_PLAY,
                    5 | 7 => 1, // All six tracks are part of the input manifest.
                    6 => 10,
                    8 => self.track,
                    _ => return UNSUPPORTED,
                };
            }
            _ => return UNSUPPORTED,
        }
        0
    }
    // Used by hosts that keep stepping the VM during a UI pause.
    #[allow(dead_code)]
    pub fn pause(&mut self, paused: bool) {
        self.update(now());
        self.host_paused = paused;
        self.publish(false);
    }
    pub fn tick(&mut self) {
        self.update(now());
        self.publish(false);
    }
}
impl Drop for Music {
    fn drop(&mut self) {
        if self.track != 0 {
            self.stop();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tmsf_and_independent_pauses() {
        let mut music = Music::new(Path::new("."));
        let mut p = [0; 8];
        assert_eq!(music.command(MCI_OPEN, 0x3200, &mut p), 0);
        assert_eq!(music.command(MCI_PLAY, FROM, &mut p), OUT_OF_RANGE);
        for track in 2..=7 {
            p[1] = track;
            p[2] = track + 1;
            let play_flags = if track == 7 { FROM } else { FROM | TO };
            assert_eq!(music.command(MCI_PLAY, play_flags | NOTIFY, &mut p), 0);
            music.update(music.last_ms + 61_200.);
            music.command(MCI_PAUSE, 0, &mut p);
            music.pause(true);
            music.pause(false);
            p[2] = 4;
            music.command(MCI_STATUS, 0, &mut p);
            assert_eq!(p[1], MODE_PAUSE);
            p[2] = 2;
            music.command(MCI_STATUS, 0, &mut p);
            assert_eq!(p[1], track | (1 << 8) | (1 << 16) | (15 << 24));
            p[2] = track + 1;
            assert_eq!(music.command(MCI_PLAY, TO | NOTIFY, &mut p), 0);
            assert!(music.position_ms >= 61_200.);
            music.update(music.last_ms + 400_000.);
            assert_eq!(music.track, track);
        }
        music.command(MCI_CLOSE, 0, &mut p);
        assert_eq!(music.track, 0);
    }
}
