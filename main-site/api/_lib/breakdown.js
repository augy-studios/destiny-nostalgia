// The score working a score page shows, shared by the finish reply and the
// score link pages so both draw exactly the same How it adds up table.

// The score working the page shows: totals, and for each turn only the
// points table's columns. Undo counts and other internals stay on the server.
// `ms` and `durationMs` keep their short names: they are JSON fields the
// browser reads (older cached pages too), so they must not change.
export function presentBreakdown(result) {
  const turns = result.turns.map((turn) => {
    return {
      turn: turn.turn,
      base: turn.base,
      ms: turn.ms,
      progress: turn.progress,
      speed: turn.speed,
      points: turn.points,
    };
  });
  return {
    score: result.score,
    sum: result.sum,
    length: result.length,
    pace: result.pace,
    turns,
    durationMs: result.durationMs,
    turnCount: result.turnCount,
  };
}
