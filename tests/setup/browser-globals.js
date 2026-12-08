import { TextDecoder, TextEncoder } from 'node:util';

// React Router 7 usa TextEncoder; jsdom não expõe os codecs do Node.
globalThis.TextEncoder ??= TextEncoder;
globalThis.TextDecoder ??= TextDecoder;
