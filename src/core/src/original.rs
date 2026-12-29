//! Gameplay rules recovered from the supplied Parkan build. Addresses refer to
//! the loaded PE32 image, not file offsets. See research/scripts/reference.py.
use glam::{Mat3, Quat, Vec2, Vec3, vec2, vec3};

// SetTimer(123, 40) in 00424f70. WM_TIMER -> 004221d0 -> 00425ca0.
// 00422b86..00422bda, 004376e0, 00424f70.
pub const CENTER: Vec2 = vec2((639 / 2) as f32, (479 / 2 - 30) as f32);
pub const F: f32 = 639.;

// 0041ea5e applies roll, yaw, pitch to camera-relative vectors, retaining
// intermediates in x87 registers and storing three single-precision values.
#[derive(Debug, Clone, Copy)]
pub struct Turn {
    pub mask: u8,
    pub rate: i32,
    pub c: f32,
    pub s: f32,
}
impl Default for Turn {
    fn default() -> Self {
        Self {
            mask: 0,
            rate: 1,
            c: 1.,
            s: 0.,
        }
    }
}
impl Turn {
    // 00426629..004266c1 and 00428590. The last mask persists during decay.
    pub fn step(&mut self, mask: u8) {
        if mask == 0 {
            if self.rate <= 1 {
                self.mask = 0;
                return;
            }
            if self.rate > 12 {
                self.rate /= 2;
            } else {
                self.rate -= 1;
            }
        } else {
            self.mask = mask;
            if self.rate < 12 {
                self.rate += 1;
            } else if self.rate < 24 {
                self.rate *= 2;
            }
        }
        self.update_angle();
    }
    fn update_angle(&mut self) {
        let (s, c) = (self.rate as f64 * (1.57075 / 640.)).sin_cos();
        self.c = c as f32;
        self.s = s as f32;
    }
    // 00405600: two separate rotations, including the old zero-axis
    // behaviour. An exactly zero offset retains the previous axis and rate.
    pub fn mouse(&mut self, x: i32, y: i32) -> [Turn; 2] {
        let dx = x - (CENTER.x as i32 - 1);
        let dy = y - (CENTER.y as i32 - 1);
        if dx != 0 {
            self.mask = if dx < 0 { 1 } else { 2 };
            self.rate = dx.abs() / 10;
            self.update_angle();
        }
        let first = *self;
        if dy != 0 {
            self.mask = if dy < 0 { 4 } else { 8 };
            self.rate = dy.abs() / 5;
            self.update_angle();
        }
        [first, *self]
    }
    pub fn rotate(&self, v: Vec3) -> Vec3 {
        let [mut x, mut y, mut z] = v.as_dvec3().to_array();
        let c = self.c as f64;
        let sin = |flag| {
            if self.mask & flag == 0 {
                self.s as f64
            } else {
                -(self.s as f64)
            }
        };
        if self.mask & 48 != 0 {
            let s = sin(16);
            (x, y) = (x * c - y * s, y * c + x * s);
        }
        if self.mask & 3 != 0 {
            let s = sin(2);
            (z, x) = (z * c - x * s, x * c + z * s);
        }
        if self.mask & 12 != 0 {
            let s = sin(4);
            (y, z) = (y * c - z * s, z * c + y * s);
        }
        vec3(x as f32, y as f32, z as f32)
    }
    pub fn view_delta(&self) -> Quat {
        let m = Mat3::from_cols(
            self.rotate(Vec3::X),
            self.rotate(Vec3::Y),
            self.rotate(Vec3::Z),
        );
        Quat::from_mat3(&m).normalize()
    }
}
