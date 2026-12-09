import { describe, expect, it, vi } from "vitest";
import { createUniqueInviteCode, generateInviteCode, INVITE_ALPHABET, isInviteCode, normalizeInviteCode } from "./invite-code";

describe("invite codes", () => {
  it("are 6 characters from an alphabet without 0, O, 1 or I", () => {
    for (const ch of "0O1I") expect(INVITE_ALPHABET).not.toContain(ch);
    for (let i = 0; i < 500; i++) {
      const code = generateInviteCode();
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      expect(isInviteCode(code)).toBe(true);
    }
  });

  it("normalises what people type", () => {
    expect(normalizeInviteCode(" elf-ajr ")).toBe("ELFAJR");
    expect(isInviteCode("ELF0JR")).toBe(false);
    expect(isInviteCode("ELFAJ")).toBe(false);
  });

  it("retries when a code is taken", async () => {
    const generate = vi.fn().mockReturnValueOnce("AAAAAA").mockReturnValueOnce("BBBBBB").mockReturnValueOnce("CCCCCC");
    const taken = new Set(["AAAAAA", "BBBBBB"]);
    const code = await createUniqueInviteCode(async (c) => taken.has(c), { generate });
    expect(code).toBe("CCCCCC");
    expect(generate).toHaveBeenCalledTimes(3);
  });

  it("gives up after the attempt limit", async () => {
    await expect(createUniqueInviteCode(async () => true, { attempts: 3 })).rejects.toThrow("free invite code");
  });
});
