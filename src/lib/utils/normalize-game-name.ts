export const normalizeGameName = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[™®©:]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9\s]/g, "")
    .trim()

/**
 * Word-preserving variant for HowLongToBeat matching: punctuation becomes a space and
 * accents are folded. Kept apart from normalizeGameName, whose output is stored in the
 * anti-cheat and macOS catalog indexes.
 */
export const normalizeGameTitle = (name: string): string => {
  const folded = name
    .replace(/[™®©]/g, "") // before NFKD, which would spell ™ out as "tm"
    .normalize("NFKD")
    .replace(/[̀-ͯ'’.]/g, "")
    .toLowerCase()
  const words = folded.replace(/[^a-z0-9]+/g, " ").trim()
  // A non-Latin title ("ペルソナ5") would shrink to nothing or a bare number: keep it raw.
  if (!/[a-z]/.test(words) && /\p{L}/u.test(folded)) {
    return name.trim().replace(/\s+/g, " ").toLowerCase()
  }
  return words
}
