use super::*;
impl Game {
    pub(super) fn io(&mut self, name: &str, a: [u32; 12]) -> Result<(u32, u32)> {
        let [x, y, z, w, q, ..] = a;
        Ok(match name {
            "CreateFileA" => {
                let p = self.string(x)?.replace('\\', "/").to_uppercase();
                let Some(key) = self.saves.key(&p) else {
                    return Ok((7, u32::MAX));
                };
                if self.trace {
                    eprintln!("open {key} mode {q}");
                }
                if (q == 3 && !self.files.contains_key(&key))
                    || (q == 1 && self.files.contains_key(&key))
                {
                    return Ok((7, u32::MAX));
                }
                let bytes = self.files.entry(key.clone()).or_default();
                if q == 2 || q == 5 {
                    bytes.clear();
                }
                self.next += 1;
                self.handles.insert(self.next, (key, 0));
                (7, self.next)
            }
            "GetFileSize" => {
                let (k, _) = &self.handles[&x];
                (
                    2,
                    self.archives
                        .get(k)
                        .map_or(self.files[k].len() as u32, |a| a.size),
                )
            }
            "CreateFileMappingA" => {
                self.next += 1;
                self.handles.insert(self.next, self.handles[&x].clone());
                (6, self.next)
            }
            "MapViewOfFile" => {
                let k = self.handles[&x].0.clone();
                if let Some(archive) = self.archives.get(&k) {
                    ensure!(q == 0 && w == 0 && z == 0, "unexpected partial view");
                    let addr = self.allocate(archive.size, false)?;
                    self.archives
                        .get_mut(&k)
                        .unwrap()
                        .mount(&self.cpu, addr, &self.files[&k])?;
                    return Ok((5, addr));
                }
                let n = if q == 0 {
                    self.files[&k].len() - w as usize
                } else {
                    q as usize
                };
                let addr = self.allocate(n as u32, false)?;
                self.cpu
                    .mem_write(addr as u64, &self.files[&k][w as usize..w as usize + n])?;
                (5, addr)
            }
            "UnmapViewOfFile" => {
                for archive in self.archives.values_mut() {
                    archive.views.retain(|&a| a != x);
                }
                self.free(x);
                (1, 1)
            }
            "CloseHandle" => {
                self.handles.remove(&x);
                (1, 1)
            }
            "ReadFile" | "WriteFile" => {
                let Some((key, pos)) = self.handles.get(&x).cloned() else {
                    return Ok((5, 0));
                };
                let n = if name == "ReadFile" {
                    let data = &self.files[&key];
                    let n = data.len().saturating_sub(pos).min(z as usize);
                    if n != 0 {
                        self.cpu.mem_write(y as u64, &data[pos..pos + n])?;
                    }
                    n
                } else {
                    ensure!(pos + z as usize <= 64 * 1024 * 1024, "guest file too large");
                    let src = self.read(y, z as usize)?;
                    if key.contains('/') {
                        self.save_dirty = true;
                    }
                    let data = self.files.get_mut(&key).unwrap();
                    if data.len() < pos + src.len() {
                        data.resize(pos + src.len(), 0);
                    }
                    data[pos..pos + src.len()].copy_from_slice(&src);
                    src.len()
                };
                self.handles.get_mut(&x).unwrap().1 += n;
                if w != 0 {
                    self.put(w, n as u32)?;
                }
                (5, 1)
            }
            "SetFilePointer" => {
                let Some((key, pos)) = self.handles.get_mut(&x) else {
                    return Ok((4, u32::MAX));
                };
                let start = match w {
                    1 => *pos,
                    2 => self.files[key].len(),
                    _ => 0,
                };
                let Some(end) = start.checked_add_signed(y as i32 as isize) else {
                    return Ok((4, u32::MAX));
                };
                *pos = end;
                (4, end as u32)
            }
            "SetEndOfFile" => {
                if let Some((k, p)) = self.handles.get(&x) {
                    self.files.get_mut(k).unwrap().truncate(*p);
                }
                (1, 1)
            }
            "FlushFileBuffers" => (1, 1),
            "FindFirstFileA"
            | "FindNextFileA"
            | "FindClose"
            | "CreateDirectoryA"
            | "SetCurrentDirectoryA"
            | "GetCurrentDirectoryA"
            | "SetEnvironmentVariableA"
            | "DeleteFileA" => return self.find_api(name, a),
            "GetDiskFreeSpaceA" => {
                for (addr, n) in [(y, 8), (z, 512), (w, 250000), (q, 500000)] {
                    self.put(addr, n)?;
                }
                (5, 1)
            }
            "GetWindowsDirectoryA" => {
                self.write(x, b"C:\\Windows\0")?;
                (2, 10)
            }
            "GlobalMemoryStatus" => {
                self.put(x + 8, 268435456)?;
                self.put(x + 12, 134217728)?;
                self.put(x + 20, 134217728)?;
                self.put(x + 28, 134217728)?;
                (1, 0)
            }

            _ => bail!("unimplemented platform service {name}"),
        })
    }
}
