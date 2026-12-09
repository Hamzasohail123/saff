import { compare, hash } from "bcryptjs";

const COST = 10;

export function hashPassword(plain: string) {
  return hash(plain, COST);
}

export function verifyPassword(plain: string, passwordHash: string) {
  return compare(plain, passwordHash);
}
