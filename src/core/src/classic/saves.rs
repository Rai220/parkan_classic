//! Parkan save directories, as used by PARKAN.EXE 00406440 / 00406a70.
//!
//! Each slot is a directory GAME0.SAV ... GAME9.SAV. Inside it are:
//! * STARSEC.DBN: 0x33fac bytes copied from guest address 00469c00.
//! * GAMENAME.DBN: the original Windows-1251 label, read with fgets(...,80).
//! * STARnnnn.INV, optional: up to 145 records of 26 little-endian f32 values
//!   per system (004156a0). 00406d60 copies these files between the active
//!   working set and a save directory. 00406b50 removes stale inventories.
//!
//! The guest uses case-insensitive names. Internal keys always use uppercase
//! and '/'. Root-level STARSEC0.DBN, STAR*.INV, configuration and scratch files
//! live in memory only. The host filesystem is never used for guest chdir,
//! enumeration or unlink. Only the ten complete slots can be synchronized.
//! Save files are staged before boot and exported to IndexedDB after a completed guest operation.

use super::Game;
use anyhow::{Result, bail, ensure};
use std::collections::HashMap;

const SLOTS: usize = 10;
const SECTOR: &str = "STARSEC.DBN";
const LABEL: &str = "GAMENAME.DBN";
const DBN_SIZE: usize = 0x33fac;
const RECORD: usize = 26 * 4;
const ROOT: &str = r"C:\PARKAN";
/// The host's own snapshot. The guest cannot address this directory.
const AUTO: &str = "AUTO.SAV/";
const CAMPAIGN: u32 = 0x469c00;
type Files = HashMap<String, Vec<u8>>;

#[derive(Default)]
pub(super) struct State {
    cwd: Option<usize>,
    created: [bool; SLOTS],
    searches: HashMap<u32, std::vec::IntoIter<Entry>>,
    // The player's slots while the snapshot is being opened.
    aside: Option<Files>,
}

fn slot_name(n: usize) -> String {
    format!("GAME{n}.SAV")
}

fn slot_index(s: &str) -> Option<usize> {
    let n = s.strip_prefix("GAME")?.strip_suffix(".SAV")?;
    if n.len() == 1 && n.as_bytes()[0].is_ascii_digit() {
        Some(usize::from(n.as_bytes()[0] - b'0'))
    } else {
        None
    }
}

pub(super) fn slot_bit(key: &str) -> u16 {
    key.split_once('/')
        .and_then(|(dir, _)| slot_index(dir))
        .map_or(0, |n| 1 << n)
}

fn inventory(s: &str) -> bool {
    s.strip_prefix("STAR")
        .and_then(|n| n.strip_suffix(".INV"))
        .is_some_and(|n| {
            n.len() == 4
                && n.bytes().all(|b| b.is_ascii_digit())
                && n.parse::<u16>().is_ok_and(|id| id < 500)
        })
}

fn allowed(s: &str) -> bool {
    matches!(s, SECTOR | LABEL) || inventory(s)
}

fn valid_size(s: &str, bytes: u64) -> bool {
    match s {
        SECTOR => bytes == DBN_SIZE as u64,
        LABEL => (1..=80).contains(&bytes),
        _ => inventory(s) && bytes <= 145 * RECORD as u64 && bytes.is_multiple_of(RECORD as u64),
    }
}

fn qualified(cwd: Option<usize>, file: &str) -> String {
    match cwd {
        Some(n) => format!("{}/{file}", slot_name(n)),
        None => file.to_owned(),
    }
}

impl State {
    // A directory can be the game root or one named slot, never a host path.
    fn directory(&self, path: &str) -> Option<Option<usize>> {
        let path = path.trim_end_matches('/');
        match path {
            "." | "" => Some(self.cwd),
            ".." if self.cwd.is_some() => Some(None),
            "C:/PARKAN" | "C:" => Some(None),
            _ => {
                let name = path.strip_prefix("C:/PARKAN/").unwrap_or(path);
                slot_index(name).map(Some)
            }
        }
    }

    fn parts(&self, path: &str) -> Option<(Option<usize>, String)> {
        let normalized = path.replace('\\', "/").to_ascii_uppercase();
        let (dir, leaf) = match normalized.rsplit_once('/') {
            Some((directory, leaf)) => (self.directory(directory)?, leaf),
            None => (self.cwd, normalized.as_str()),
        };
        if leaf.is_empty() || leaf.len() > 64 || matches!(leaf, "." | "..") {
            return None;
        }
        Some((dir, leaf.to_owned()))
    }

    /// Use this for CreateFileA before looking up Game::files. Fall back
    /// to the installation only for flat (non-slot) keys.
    pub(super) fn key(&self, path: &str) -> Option<String> {
        let (dir, leaf) = self.parts(path)?;
        if !leaf
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c))
            || dir.is_some() && !allowed(&leaf)
        {
            return None;
        }
        Some(qualified(dir, &leaf))
    }

    fn present(files: &Files, n: usize) -> bool {
        [SECTOR, LABEL].iter().all(|s| {
            files
                .get(&qualified(Some(n), s))
                .is_some_and(|b| valid_size(s, b.len() as u64))
        })
    }

    fn entries(&self, files: &Files, pattern: &str) -> Vec<Entry> {
        let Some((dir, mask)) = self.parts(pattern) else {
            return Vec::new();
        };
        let matches = |s: &str| match mask.as_str() {
            "*.*" | "*" => true,
            "*.SAV" => slot_index(s).is_some(),
            "*.INV" => inventory(s),
            "*.DBN" => matches!(s, SECTOR | LABEL),
            _ => s == mask,
        };
        let mut results = Vec::new();
        if dir.is_none() {
            for n in 0..SLOTS {
                let name = slot_name(n);
                if matches(&name) && Self::present(files, n) {
                    results.push(Entry {
                        name,
                        directory: true,
                        size: 0,
                    });
                }
            }
        }
        let prefix = qualified(dir, "");
        for (key, data) in files {
            if let Some(leaf) = key.strip_prefix(&prefix)
                && (inventory(leaf) || (dir.is_some() && allowed(leaf)))
                && matches(leaf)
            {
                results.push(Entry {
                    name: leaf.to_owned(),
                    directory: false,
                    size: data.len() as u32,
                });
            }
        }
        results.sort_by(|a, b| a.name.cmp(&b.name));
        results
    }
}

struct Entry {
    name: String,
    directory: bool,
    size: u32,
}
impl Entry {
    fn write(&self, game: &mut Game, ptr: u32) -> Result<()> {
        // Win32 x86 WIN32_FIND_DATAA. Leave all three FILETIMEs zero:
        // 004384c0 handles missing timestamps without invoking timezone code.
        // The displayed date comes from GAMENAME.DBN, not filesystem time.
        let mut buf = [0u8; 320];
        buf[0] = if self.directory { 0x10 } else { 0x80 };
        buf[32..36].copy_from_slice(&self.size.to_le_bytes());
        buf[44..44 + self.name.len()].copy_from_slice(self.name.as_bytes());
        game.write(ptr, &buf)
    }
}

impl Game {
    // Called between game steps after IndexedDB has committed or refused
    // the write. Refresh only slot directories, never the active sector.
    pub fn replace_saves(&mut self, slots: Files) {
        self.files.retain(|key, _| slot_bit(key) == 0);
        self.files.extend(slots);
        for n in 0..SLOTS {
            self.saves.created[n] = State::present(&self.files, n);
        }
    }

    /// 00406440 writes one block of guest memory and the active inventories.
    /// Copy the same bytes between two ticks, without running any guest code.
    /// The two states that the original save handler first has to unwind
    /// (automatic flight, a closing display) are left to the next attempt.
    pub(super) fn autosave(&mut self) -> Result<bool> {
        if self.state()? & 128 == 0 || self.get(0x49e420)? & 255 != 0 || self.get(0x49db90)? == 100
        {
            return Ok(false);
        }
        let seconds = self.get(0x498164)?;
        let label = format!("AUTO {}:{:02}", seconds / 3600, seconds / 60 % 60);
        let put = |leaf: &str, v: &[u8]| {
            let k = format!("{AUTO}{leaf}");
            unsafe { crate::put_slot(k.as_ptr(), k.len(), v.as_ptr(), v.len()) }
        };
        put(SECTOR, &self.read(CAMPAIGN, DBN_SIZE)?);
        put(LABEL, label.as_bytes());
        for (k, v) in self.files.iter().filter(|(k, _)| inventory(k)) {
            put(k, v);
        }
        crate::send(6, "");
        Ok(true)
    }

    /// Load the snapshot through the original slot browser. It takes the
    /// place of the first slot for this, and the player's ten slots come
    /// back before the guest can write anything. Like boot, returns false
    /// while a library record is missing.
    pub fn open_autosave(&mut self) -> Result<bool> {
        if self.saves.aside.is_none() {
            let (auto, slots): (Files, Files) = self
                .files
                .extract_if(|k, _| k.contains(".SAV/"))
                .partition(|(k, _)| k.starts_with(AUTO));
            let first = slot_name(0) + "/";
            for (k, v) in auto {
                self.files.insert(k.replacen(AUTO, &first, 1), v);
            }
            self.saves.aside = Some(slots);
        }
        if self.slot_step < 90 {
            if !self.open_load_slots()? {
                return Ok(false);
            }
            self.menu_click(320, 120);
            self.slot_step = 90;
        }
        while self.pending.is_some() && self.slot_step < 98 {
            self.slot_step += !self.awaiting_library as u32;
            self.tick()?;
            if self.awaiting_library {
                return Ok(false);
            }
        }
        ensure!(self.pending.is_none(), "autosave not loaded");
        let slots = self.saves.aside.take().unwrap_or_default();
        self.replace_saves(slots);
        self.dirty_slots = 0;
        Ok(true)
    }

    /// Also handles the two directory operations and relative DeleteFileA.
    /// CWD remains private to this game, including the CRT's =C: variable.
    pub(super) fn find_api(&mut self, name: &str, a: [u32; 12]) -> Result<(u32, u32)> {
        let [x, y, ..] = a;
        Ok(match name {
            "FindFirstFileA" => {
                let mut it = self
                    .saves
                    .entries(&self.files, &self.string(x)?)
                    .into_iter();
                if let Some(first) = it.next() {
                    first.write(self, y)?;
                    self.next += 1;
                    self.saves.searches.insert(self.next, it);
                    (2, self.next)
                } else {
                    (2, u32::MAX)
                }
            }
            "FindNextFileA" => {
                let item = self.saves.searches.get_mut(&x).and_then(Iterator::next);
                if let Some(e) = item {
                    e.write(self, y)?;
                    (2, 1)
                } else {
                    (2, 0)
                }
            }
            "FindClose" => (1, self.saves.searches.remove(&x).is_some() as u32),
            "CreateDirectoryA" | "SetCurrentDirectoryA" => {
                let path = self.string(x)?.replace('\\', "/").to_ascii_uppercase();
                let make = name == "CreateDirectoryA";
                let pop = if make { 2 } else { 1 };
                let Some(dir) = self.saves.directory(&path) else {
                    return Ok((pop, 0));
                };
                if make {
                    if let Some(n) = dir {
                        self.saves.created[n] = true;
                        (2, 1)
                    } else {
                        (2, 0)
                    }
                } else if dir
                    .is_none_or(|n| self.saves.created[n] || State::present(&self.files, n))
                {
                    self.saves.cwd = dir;
                    (1, 1)
                } else {
                    (1, 0)
                }
            }
            "GetCurrentDirectoryA" => {
                let mut path = ROOT.to_owned();
                if let Some(n) = self.saves.cwd {
                    path.push('\\');
                    path.push_str(&slot_name(n));
                }
                let len = path.len() as u32;
                if x > len {
                    path.push('\0');
                    self.write(y, path.as_bytes())?;
                    (2, len)
                } else {
                    (2, len + 1)
                }
            }
            "SetEnvironmentVariableA" => (2, 1),
            "DeleteFileA" => {
                let Some(key) = self.saves.key(&self.string(x)?) else {
                    return Ok((1, 0));
                };
                (1, self.files.remove(&key).is_some() as u32)
            }
            _ => bail!("unsupported directory API {name}"),
        })
    }
}
