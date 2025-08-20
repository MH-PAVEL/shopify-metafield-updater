// Updated fieldConfig.js
import * as generators from "./generators/index.js";

export const FIELD_CONFIG = {
  // Single image fields
  scent_lifestyle_image: generators.generateScentLifestyleImage,

  // Text fields
  combination_of_notes: generators.generateCombinationOfNotes,
  goals_specific_notes_description:
    generators.generateGoalsSpecificNotesDescription,
};

// Separate config for fields that generate multiple images
export const MULTI_IMAGE_FIELDS = {
  // Regular note images
  top_vnotes: generators.generateTopVnotesImages,
  middle_vnotes: generators.generateMiddleVnotesImages,
  bottom_vnotes: generators.generateBottomVnotesImages,

  // Goals-specific notes images (FIXED: proper mapping)
  goals_specific_notes: generators.generateGoalsSpecificNotesImages,

  // Season/occasion images
  season: generators.generateSeasonImages,
  occasion: generators.generateOccasionImages,
};
