// Zentraler, veränderlicher Spielzustand.
// G.S ist der aktuelle Run (null vor dem ersten Start), G.rng der Zufallsgenerator
// (Math.random oder im Modus "Täglich" ein gesäter Generator).
export const G = { S: null, rng: Math.random };
