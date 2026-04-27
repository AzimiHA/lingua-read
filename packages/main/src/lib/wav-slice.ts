export function buildWavHeader(pcm: Buffer, sampleRate: number, channels: number, bitsPerSample: number): Buffer {
  const byteRate = sampleRate * channels * (bitsPerSample / 8)
  const blockAlign = channels * (bitsPerSample / 8)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)            // PCM
  header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(bitsPerSample, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

// Slice a standard 44-byte-header WAV buffer between two timestamps (ms).
export function sliceWav(wav: Buffer, startMs: number, endMs: number): Buffer {
  const sampleRate  = wav.readUInt32LE(24)
  const channels    = wav.readUInt16LE(22)
  const bitsPerSample = wav.readUInt16LE(34)
  const bytesPerFrame = channels * (bitsPerSample / 8)

  const startByte = 44 + Math.floor(startMs * sampleRate / 1000) * bytesPerFrame
  const endByte   = 44 + Math.ceil(endMs   * sampleRate / 1000) * bytesPerFrame
  const s = Math.min(Math.max(startByte, 44), wav.length)
  const e = Math.min(endByte, wav.length)
  const pcm = wav.slice(s, e)

  const header = Buffer.alloc(44)
  wav.copy(header, 0, 0, 44)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}
