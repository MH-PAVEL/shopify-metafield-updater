// // utils/cacheManager.js - Utility to manage image cache
// import { getCacheStats, getCachedImageUrl } from "./cloudinaryUploader.js";

// /**
//  * Display cache statistics
//  */
// export function displayCacheStats() {
//   const stats = getCacheStats();
//   console.log("\n📊 Image Cache Statistics:");
//   console.log(`Total cached images: ${stats.totalImages}`);
//   console.log("Categories:");
//   Object.entries(stats.categories).forEach(([category, count]) => {
//     console.log(`  - ${category}: ${count} images`);
//   });
// }

// /**
//  * Check if specific images exist in cache
//  * @param {Array} imageNames - Array of image names to check
//  * @returns {Object} Object with cache status for each image
//  */
// export function checkImagesInCache(imageNames) {
//   const results = {};
//   imageNames.forEach((name) => {
//     results[name] = {
//       cached: !!getCachedImageUrl(name),
//       url: getCachedImageUrl(name),
//     };
//   });
//   return results;
// }
