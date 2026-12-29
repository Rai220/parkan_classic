//! Interface to the isolated 32-bit guest CPU in the game's Web Worker.
use anyhow::Result;
#[allow(clippy::upper_case_acronyms)]
#[repr(u32)]
#[derive(Copy, Clone)]
pub enum Reg {
    EAX,
    EBX,
    ECX,
    EDX,
    ESI,
    EDI,
    EBP,
    ESP,
    EIP,
    FPCW,
}
#[link(wasm_import_module = "env")]
unsafe extern "C" {
    fn pk_map(p: u32, n: u32);
    fn pk_write(p: u32, b: *const u8, n: usize);
    fn pk_read(p: u32, b: *mut u8, n: usize);
    fn pk_getreg(id: u32) -> u32;
    fn pk_setreg(id: u32, v: u32);
    fn pk_run(p: u32);
    fn pk_exits(p: *const u32, n: usize);
}
pub struct Cpu;
impl Cpu {
    pub fn mem_map(&self, p: u64, n: u64) -> Result<()> {
        unsafe { pk_map(p as _, n as _) };
        Ok(())
    }
    pub fn mem_write(&self, p: u64, b: &[u8]) -> Result<()> {
        unsafe { pk_write(p as _, b.as_ptr(), b.len()) };
        Ok(())
    }
    pub fn mem_read(&self, p: u64, b: &mut [u8]) -> Result<()> {
        unsafe { pk_read(p as _, b.as_mut_ptr(), b.len()) };
        Ok(())
    }
    pub fn mem_read_as_vec(&self, p: u64, n: usize) -> Result<Vec<u8>> {
        let mut b = vec![0; n];
        self.mem_read(p, &mut b)?;
        Ok(b)
    }
    pub fn reg_read(&self, id: Reg) -> Result<u64> {
        Ok(unsafe { pk_getreg(id as _) } as u64)
    }
    pub fn reg_write(&self, id: Reg, v: u64) -> Result<()> {
        unsafe { pk_setreg(id as _, v as _) };
        Ok(())
    }
    pub fn set_exits(&self, exits: &[u32]) {
        unsafe { pk_exits(exits.as_ptr(), exits.len()) }
    }
    pub fn emu_start(&self, pc: u64, _end: u64, _timeout: u64, _count: u32) -> Result<()> {
        unsafe { pk_run(pc as _) };
        Ok(())
    }
}
