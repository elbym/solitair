// Zentraler, veränderlicher Spielzustand.
// G.S ist der aktuelle Run (null vor dem ersten Start), G.rng der Zufallsgenerator
// (Math.random oder im Modus "Täglich" ein gesäter Generator).
// G.hist enthält die Schnappschüsse für "Rückgängig" (siehe checkpoint/undo in run.js).
export const G = { S: null, rng: Math.random, hist: [] };
