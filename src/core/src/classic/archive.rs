// The ship needs only a small subset of four large NGI libraries. Preserve
// both resource IDs and byte offsets. Each mounted view reserves the same
// guest address range as before, but copies only the supplied spans.
use super::*;
use std::ops::Range;

pub(super) struct Archive {
    pub size: u32,
    spans: Vec<(Range<u32>, Range<usize>)>,
    pub views: Vec<u32>,
}
impl Archive {
    fn read(bytes: &[u8]) -> Result<Self> {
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
            (64..=32 * 1024 * 1024).contains(&size) && (1..4096).contains(&count),
            "bad archive size"
        );
        let mut spans = Vec::new();
        let (mut pos, mut last) = (8, 0);
        for _ in 0..count {
            let start = field(pos)?;
            let n = field(pos + 4)?;
            ensure!(
                start >= last && start < size && n > 0 && n <= size - start,
                "bad archive span"
            );
            last = start + n;
            pos += 8;
            let end = pos + n as usize;
            ensure!(end <= bytes.len(), "truncated archive span");
            spans.push((start..last, pos..end));
            pos = end;
        }
        ensure!(
            pos == bytes.len() && spans[0].0.start == 0 && spans[0].0.end >= 32 && last == size,
            "incomplete archive index"
        );
        let dir = spans[0].1.start;
        let count = u16::from_le_bytes([bytes[dir + 4], bytes[dir + 5]]) as u32;
        ensure!(
            spans[0].0.end >= 32 + count * 32,
            "truncated library directory"
        );
        Ok(Self {
            size,
            spans,
            views: Vec::new(),
        })
    }
    pub fn mount(&mut self, cpu: &Cpu, addr: u32, bytes: &[u8]) -> Result<()> {
        for (r, source) in &self.spans {
            cpu.mem_write((addr + r.start) as u64, &bytes[source.clone()])?;
        }
        self.views.push(addr);
        Ok(())
    }
    fn includes(&self, start: u32, size: u32) -> bool {
        let Some(end) = start.checked_add(size) else {
            return false;
        };
        size == 0
            || self
                .spans
                .iter()
                .any(|(r, _)| r.start <= start && end <= r.end)
    }
    fn expand(&self, cpu: &Cpu, bytes: &[u8], partial: &[u8]) -> Result<()> {
        ensure!(bytes.len() == self.size as usize, "wrong library length");
        let mut prev = 0;
        for (r, src) in &self.spans {
            let start = r.start as usize;
            ensure!(
                bytes[start..r.end as usize] == partial[src.clone()],
                "library version changed"
            );
            // Do not overwrite already-loaded records that the game uses.
            for addr in &self.views {
                if prev < start {
                    cpu.mem_write(*addr as u64 + prev as u64, &bytes[prev..start])?;
                }
            }
            prev = r.end as usize;
        }
        Ok(())
    }
}

impl Game {
    pub fn supply(&mut self, key: String, bytes: Vec<u8>) -> Result<()> {
        if let Some(file) = key.strip_suffix(".PART") {
            ensure!(
                matches!(
                    file,
                    "BIN.LIB" | "ROBOT.LIB" | "TEXTURES.LIB" | "WSOUND.LIB"
                ),
                "unknown library"
            );
            if !self.files.contains_key(file) {
                self.archives
                    .insert(file.to_owned(), Archive::read(&bytes)?);
                self.files.insert(file.to_owned(), bytes);
            }
            return Ok(());
        }
        ensure!(
            Self::interior(&key) && !bytes.is_empty(),
            "invalid late asset"
        );
        if let Some(lib) = self.archives.get(&key) {
            lib.expand(&self.cpu, &bytes, &self.files[&key])?;
            self.archives.remove(&key);
            self.files.insert(key, bytes);
        } else {
            self.files.entry(key).or_insert(bytes);
        }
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
                return Ok(Some(key.clone()));
            }
            break;
        }
        Ok(None)
    }
    pub(super) fn wait_for_library(&mut self, at: u32, key: &str) {
        self.pending = Some(at);
        self.awaiting_library = true;
        crate::send(5, key);
    }
}
