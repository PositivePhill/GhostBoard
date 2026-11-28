import { GhostMascot } from "@/components/GhostIcon";

/** Decoration behind the board: twinkling stars and a few faint wandering ghosts. */
export function GhostSky() {
  return (
    <div className="gb-sky" aria-hidden="true">
      <div className="gb-stars" />
      <div className="gb-stars gb-stars-late" />
      {[1, 2, 3].map((n) => (
        <span key={n} className={`gb-wanderer gb-wanderer-${n}`}>
          <GhostMascot />
        </span>
      ))}
    </div>
  );
}
