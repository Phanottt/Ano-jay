// The paper/grain mood is a per-film choice, not a default.
//   'clean'   (default): the storybook look with only a whisper of paper texture: any genre (explainers, comedy, history-lite).
//   'mystery' : the heavier grainy, blotchy, vignetted print of the Taured short: unsolved mysteries, true crime, history x mystery.
// Set it once per film with MOOD in story.ts. (wobble = the 4-frame line boil: part of the style, the same in both moods.)
export type Mood = 'clean' | 'mystery';
export const MOODS: Record<Mood, {wobble: number; blotch: number; grain: number; fibres: number; vig: number}> = {
  clean: {wobble: 2.2, blotch: 0.02, grain: 0.012, fibres: 0.15, vig: 0.1},
  mystery: {wobble: 2.2, blotch: 0.075, grain: 0.055, fibres: 0.6, vig: 0.22},
};
