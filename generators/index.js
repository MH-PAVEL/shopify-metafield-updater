// generators/index.js
// Text generators

export { generateCombinationOfNotes } from "./goalsSpecificManager.js";

// Goals-specific generators (centralized)
export {
  generateGoalsSpecificNotes,
  generateGoalsSpecificNotesDescription,
  generateGoalsSpecificNotesImages,
  clearGoalsAnalysisCache,
  debugGoalsAnalysisCache,
} from "./goalsSpecificManager.js";

// Image generators
export { generateScentLifestyleImage } from "./imageGenerators.js";
export { generateTopVnotesImages } from "./imageGenerators.js";
export { generateMiddleVnotesImages } from "./imageGenerators.js";
export { generateBottomVnotesImages } from "./imageGenerators.js";
export { generateSeasonImages } from "./imageGenerators.js";
export { generateOccasionImages } from "./imageGenerators.js";
