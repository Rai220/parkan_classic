// A level needs only a small subset of the large NGI libraries. Preserve
// both resource IDs and byte offsets. Each mounted view reserves the same
// guest address range as before, but copies only the supplied spans. More
// spans can arrive at any time until the library is complete.
use super::*;
use std::ops::Range;

#[derive(Default)]
pub(super) struct Archive {
    pub size: u32,
    spans: Vec<(u32, Vec<u8>)>,
    // Merged and sorted. Neighbouring resources may share a byte.
    known: Vec<Range<u32>>,
    pub views: Vec<u32>,
}
impl Archive {
    fn add(&mut self, cpu: &Cpu, bytes: &[u8]) -> Result<()> {
        let field = |pos: usize| -> Result<u32> {
            Ok(u32::from_le_bytes(
                bytes
                    .get(pos..pos + 4)
                    .context("short range header")?
                    .try_into()?,
            ))
        };
        let size = field(0)?;
        let count = field(4)?;
        ensure!(
            (64..=32 * 1024 * 1024).contains(&size)
                && (1..4096).contains(&count)
                && (self.size == 0 || self.size == size),
            "bad archive size"
        );
        let mut pos = 8;
        for _ in 0..count {
            let start = field(pos)?;
            let n = field(pos + 4)?;
            ensure!(
                start < size && n > 0 && n <= size - start,
                "bad archive span"
            );
            pos += 8;
            let data = bytes
                .get(pos..pos + n as usize)
                .context("truncated archive span")?;
            pos += n as usize;
            for addr in &self.views {
                cpu.mem_write((addr + start) as u64, data)?;
            }
            self.spans.push((start, data.to_vec()));
            self.known.push(start..start + n);
        }
        ensure!(pos == bytes.len(), "incomplete archive index");
        self.size = size;
        self.known.sort_by_key(|r| r.start);
        self.known.dedup_by(|b, a| {
            let joined = b.start <= a.end;
            if joined {
                a.end = a.end.max(b.end);
            }
            joined
        });
        Ok(())
    }
    pub fn mount(&mut self, cpu: &Cpu, addr: u32) -> Result<()> {
        for (start, data) in &self.spans {
            cpu.mem_write((addr + start) as u64, data)?;
        }
        self.views.push(addr);
        Ok(())
    }
    fn includes(&self, start: u32, size: u32) -> bool {
        let Some(end) = start.checked_add(size) else {
            return false;
        };
        size == 0 || self.known.iter().any(|r| r.start <= start && end <= r.end)
    }
    // The game can open a library as soon as its directory is present.
    fn directory(&self) -> bool {
        let count = self
            .spans
            .iter()
            .find(|(start, d)| *start == 0 && d.len() > 5);
        count.is_some_and(|(_, d)| {
            self.includes(0, 32 + 32 * u16::from_le_bytes([d[4], d[5]]) as u32)
        })
    }
    fn complete(&self) -> Option<Vec<u8>> {
        if !self.includes(0, self.size) {
            return None;
        }
        let mut file = vec![0; self.size as usize];
        for (start, data) in &self.spans {
            file[*start as usize..][..data.len()].copy_from_slice(data);
        }
        Some(file)
    }
}

impl Game {
    pub fn supply(&mut self, key: String, bytes: Vec<u8>) -> Result<()> {
        if let Some(file) = key.strip_suffix(".PART") {
            ensure!(file.ends_with(".LIB"), "unknown library");
            let whole = self.files.get(file).is_some_and(|b| !b.is_empty());
            if !whole {
                let archive = self.archives.entry(file.to_owned()).or_default();
                archive.add(&self.cpu, &bytes)?;
                if let Some(bytes) = archive.complete() {
                    self.archives.remove(file);
                    self.files.insert(file.to_owned(), bytes);
                } else if archive.directory() {
                    self.files.insert(file.to_owned(), vec![]);
                }
            }
            return Ok(());
        }
        ensure!(
            Self::interior(&key) && !bytes.is_empty(),
            "invalid late asset"
        );
        self.files.entry(key).or_insert(bytes);
        Ok(())
    }
    // Inspect the original index *after* rsOpenLib has prepared it. Preserve
    // the prologue of each function so all original loader code still runs.
    pub(super) fn install_archive_checks(&mut self) -> Result<()> {
        let scratch = 0x560000u32;
        self.cpu.mem_map(scratch as u64, 4096)?;
        for (i, (entry, n)) in [(0x1000c820u32, 2), (0x1000c8b0, 2), (0x1000c940, 3)]
            .into_iter()
            .enumerate()
        {
            let dest = scratch + 16 * i as u32;
            let mut code = self.read(entry, n)?;
            code.push(0xe9);
            code.extend_from_slice(&entry.wrapping_sub(dest + 5).to_le_bytes());
            self.write(dest, &code)?;
            self.services.insert(entry, "resource_check".into());
            self.loader_entries.insert(entry, dest);
        }
        Ok(())
    }
    pub(super) fn missing_library(&self, lib: u32, id: u32) -> Result<Option<String>> {
        if self.archives.is_empty() || self.get(lib)? != 0x694c7352 || id >= self.get(lib + 4)? {
            return Ok(None);
        }
        let base = self.get(lib + 52)?;
        for (key, mapping) in &self.archives {
            if !mapping.views.contains(&base) {
                continue;
            }
            let record = lib + id * 64;
            let offset = self.get(record + 0x54)?.wrapping_sub(base);
            let len = self.get(record + 0x58)?;
            if !mapping.includes(offset, len) {
                return Ok(Some(format!("{key} {offset} {len}")));
            }
            break;
        }
        Ok(None)
    }
    // The loader returns an unpacked sound as a pointer into the library. No
    // loader entry sees that record, so check it when the sound is created.
    pub(super) fn missing_sound(&self, wave: u32) -> Result<Option<String>> {
        for (key, mapping) in &self.archives {
            for view in &mapping.views {
                let offset = wave.wrapping_sub(*view);
                if offset >= mapping.size {
                    continue;
                }
                let mut len = 8;
                if mapping.includes(offset, len) && self.get(wave)? == u32::from_le_bytes(*b"RIFF")
                {
                    len = self.get(wave + 4)?.saturating_add(8);
                }
                len = len.min(mapping.size - offset);
                if !mapping.includes(offset, len) {
                    return Ok(Some(format!("{key} {offset} {len}")));
                }
            }
        }
        Ok(None)
    }
    pub(super) fn wait_for_library(&mut self, at: u32, key: &str) {
        self.pending = Some(at);
        self.awaiting_library = true;
        crate::send(5, key);
    }
    // The level that 00416320 and 004165b0 are about to choose. It lets the
    // host load the next map during the approach film. A wrong guess only
    // costs time, a missing record is still requested by name.
    pub(crate) fn destination(&self) -> Result<String> {
        let target = self.get(0x498238)? as i32;
        if target < 1 {
            return Ok("PARKAN".into());
        }
        let object = 0x486e4c + target as u32 * 0x10c;
        let body = self.get(object + 0x3c)?;
        Ok(match (self.get(object)? >> 8) & 255 {
            1 => {
                let planet = 0x47a23c + body.wrapping_mul(0x44);
                let sector = self.get(0x471d54 + self.get(0x49d998)?.wrapping_mul(0x40))?;
                if sector == 5 {
                    "ARGUS".into()
                } else if body == self.get(0x49d964)? {
                    "TELE".into()
                } else if body == self.get(0x49d92c)? && f32::from_bits(self.get(0x498100)?) > 0. {
                    "TIME".into()
                } else if sector == 4 {
                    "STATION".into()
                } else if body == self.get(0x49d928)? {
                    "PRICH".into()
                } else if (self.get(planet + 0x34)? as i32).abs() == 13 {
                    "JUMPER".into()
                } else {
                    format!("LAB{}", self.get(planet)? as i32 % 23 + 1)
                }
            }
            2 => format!("SHIP{}", self.get(object + 12)?),
            8 => {
                let kind = self.get(0x482710 + body.wrapping_mul(0x24))? as i32;
                if body == self.get(0x471d58 + self.get(0x49d998)?.wrapping_mul(0x40))? {
                    format!("SATP{}", kind.unsigned_abs() % 2 + 1)
                } else {
                    format!("SAT{}", kind % 5 + 1)
                }
            }
            _ => String::new(),
        })
    }
}
