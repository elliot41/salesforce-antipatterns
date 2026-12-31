import pako from 'pako';
const S = b => { b.toString = function () { return new TextDecoder().decode(this); }; return b; };
export const gunzipSync = b => S(pako.ungzip(new Uint8Array(b))), inflateSync = b => S(pako.inflate(new Uint8Array(b)));
export const gzipSync = b => pako.gzip(b), deflateSync = b => pako.deflate(b), deflateRawSync = b => pako.deflateRaw(b), inflateRawSync = b => S(pako.inflateRaw(new Uint8Array(b)));
export const brotliDecompressSync = () => { throw new Error('brotli') }, brotliCompressSync = brotliDecompressSync, constants = {};
export const crc32 = () => 0;
export default {};
