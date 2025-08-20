// generators/textGenerators.js
import { findPerfumeByTitle } from "../utils/dataLoader.js";

/**
 * Generate season data (unchanged)
 */
export async function generateSeason(productTitle) {
  console.log(`🔄 Generating season data for: ${productTitle}`);

  const perfumeData = findPerfumeByTitle(productTitle);
  if (!perfumeData || !perfumeData.seasons) {
    return "All Seasons";
  }

  const seasons = perfumeData.seasons.join(", ");
  console.log(`✅ Generated seasons: ${seasons}`);
  return seasons;
}

/**
 * Generate occasion data (unchanged)
 */
export async function generateOccasion(productTitle) {
  console.log(`🔄 Generating occasion data for: ${productTitle}`);

  const perfumeData = findPerfumeByTitle(productTitle);
  if (!perfumeData || !perfumeData.occasions) {
    return "Any Occasion";
  }

  const occasions = perfumeData.occasions.join(", ");
  console.log(`✅ Generated occasions: ${occasions}`);
  return occasions;
}
