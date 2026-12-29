module.exports = function tone(hz = 600, seconds = 1) {
  const bytes = 16000 * seconds,
    b = Buffer.alloc(44 + bytes);
  b.write("RIFF");
  b.writeUInt32LE(36 + bytes, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(16000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(bytes, 40);
  for (let i = 0; i < bytes / 2; i++)
    b.writeInt16LE(
      Math.round(8000 * Math.sin((2 * Math.PI * hz * i) / 8000)),
      44 + 2 * i,
    );
  return b;
};
