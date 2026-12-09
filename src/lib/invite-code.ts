/**
 * Web Crypto rather than `node:crypto`: this module is also imported by client code
 * (the code entry field), and `node:crypto` drags a 400 KB polyfill into the bundle.
 * The alphabet has 32 letters, which divides 2^32 evenly, so there's no modulo bias.
 */
function randomInt(max: number) {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % max;
}

/** 6 characters, no 0/O/1/I so codes read cleanly off a phone screen or a WhatsApp message. */
export const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_LENGTH = 6;

export function generateInviteCode(nextInt: (max: number) => number = randomInt): string {
  let code = "";
  for (let i = 0; i < INVITE_LENGTH; i++) code += INVITE_ALPHABET[nextInt(INVITE_ALPHABET.length)];
  return code;
}

/** Uppercase and drop the spaces and dashes people add when typing a code. */
export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "");
}

export function isInviteCode(value: string): boolean {
  return value.length === INVITE_LENGTH && [...value].every((c) => INVITE_ALPHABET.includes(c));
}

/** Generate a code that `exists` says is free, retrying on collisions. */
export async function createUniqueInviteCode(
  exists: (code: string) => Promise<boolean>,
  { attempts = 8, generate = () => generateInviteCode() }: { attempts?: number; generate?: () => string } = {},
): Promise<string> {
  for (let i = 0; i < attempts; i++) {
    const code = generate();
    if (!(await exists(code))) return code;
  }
  throw new Error("Couldn't find a free invite code");
}
