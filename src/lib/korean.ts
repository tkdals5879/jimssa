export function withParticle(word: string, consonant: string, vowel: string): string {
  const last = word.trim().charCodeAt(word.trim().length - 1);
  if (last < 0xac00 || last > 0xd7a3) return `${word}${vowel}`;
  const tail = (last - 0xac00) % 28;
  if (consonant === "으로" && tail === 8) return `${word}${vowel}`;
  return `${word}${tail ? consonant : vowel}`;
}
