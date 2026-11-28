/** The moods a post can carry. Only these ids are accepted or shown. */
export const MOODS = [
  { id: "joy", label: "Joy", emoji: "✨", color: "#fcd34d" },
  { id: "love", label: "Love", emoji: "💗", color: "#f9a8d4" },
  { id: "calm", label: "Calm", emoji: "🌿", color: "#86efac" },
  { id: "blue", label: "Blue", emoji: "🌧️", color: "#93c5fd" },
  { id: "spooky", label: "Spooky", emoji: "🎃", color: "#c4b5fd" },
] as const;

export type Mood = (typeof MOODS)[number];

export function findMood(id: unknown): Mood | undefined {
  return MOODS.find((mood) => mood.id === id);
}
