// Instances can grow their memory while allocating a new sample. Always
// reacquire the view, then transfer a distinct copy of only the PCM bytes.
export function audioImports(memory, post = (msg, transfer) => self.postMessage(msg, transfer)) {
  return {
    pk_audio_time: () => performance.now(),
    pk_audio_sample(id, ptr, size, hz, bits) {
      const mem = memory();
      const pcm = new Uint8Array(mem.buffer ?? mem, ptr >>> 0, size >>> 0).slice();
      post({type: "audio", op: "sample", id, pcm, hz, bits}, [pcm.buffer]);
    },
    pk_audio_voice(code, id, index, flag, hz, left, right) {
      post({type: "audio", op: "voice", code, id, index, flag, hz, left, right}, []);
    },
    pk_audio_cd(track, flags) {
      post({type: "audio", op: "cd", track, flags}, []);
    },
  };
}
