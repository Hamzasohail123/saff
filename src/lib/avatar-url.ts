/** Where an avatar is served (src/app/avatar/[seed]/route.ts). Safe to use in client code. */
export function avatarUrl(seed: string): string {
  return `/avatar/${encodeURIComponent(seed || "saff")}.svg`;
}
