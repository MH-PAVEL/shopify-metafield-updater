// utils/dataLoader.js
import fs from "node:fs";
import path from "node:path";

let perfumeData = null;

/**
 * Load and cache perfume data from JSON file
 * @returns {Array} Array of perfume objects
 */
export function loadPerfumeData() {
  if (perfumeData) {
    return perfumeData;
  }

  try {
    const jsonPath = path.join(process.cwd(), "transformed_perfumes.json");
    const rawData = fs.readFileSync(jsonPath, "utf8");
    perfumeData = JSON.parse(rawData);
    console.log(`📊 Loaded ${perfumeData.length} perfumes from database`);
    return perfumeData;
  } catch (error) {
    console.error("❌ Failed to load perfume data:", error.message);
    throw new Error("Could not load transformed_perfumes.json file");
  }
}

/**
 * Find perfume data by title
 * @param {string} productTitle - Title to search for
 * @returns {Object|null} Perfume data object or null if not found
 */
export function findPerfumeByTitle(productTitle) {
  const data = loadPerfumeData();
  const perfume = data.find(
    (item) => item.title.toLowerCase() === productTitle.toLowerCase()
  );

  if (!perfume) {
    console.warn(`⚠️  Perfume data not found for: ${productTitle}`);
    return null;
  }

  console.log(`✅ Found perfume data for: ${productTitle}`);
  return perfume;
}
