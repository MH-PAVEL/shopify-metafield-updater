// // utils/shopifyUrlCache.js
// import fs from "node:fs";
// import path from "node:path";

// const SHOPIFY_CACHE_FILE = "shopify_image_cache.json";

// /**
//  * Load existing Shopify URL cache
//  * @returns {Object} Cache object with Shopify URLs and IDs
//  */
// function loadShopifyCache() {
//   try {
//     if (fs.existsSync(SHOPIFY_CACHE_FILE)) {
//       const cacheData = fs.readFileSync(SHOPIFY_CACHE_FILE, "utf8");

//       // Check if file is empty or contains only whitespace
//       if (!cacheData.trim()) {
//         console.log("📝 Shopify cache file is empty, starting fresh");
//         return {};
//       }

//       try {
//         return JSON.parse(cacheData);
//       } catch (parseError) {
//         console.warn(
//           "⚠️  Corrupted Shopify cache file, creating backup and starting fresh"
//         );

//         // Create backup of corrupted file
//         const backupFile = `${SHOPIFY_CACHE_FILE}.backup.${Date.now()}`;
//         fs.writeFileSync(backupFile, cacheData);
//         console.log(`📋 Backup created: ${backupFile}`);

//         // Return empty cache
//         return {};
//       }
//     }
//   } catch (error) {
//     console.warn("⚠️  Failed to load Shopify cache:", error.message);
//   }
//   return {};
// }

// /**
//  * Save Shopify cache to file
//  * @param {Object} cache - Cache object to save
//  */
// function saveShopifyCache(cache) {
//   try {
//     // Validate cache object before saving
//     if (typeof cache !== "object" || cache === null) {
//       console.error("❌ Invalid cache object, skipping save");
//       return;
//     }

//     const jsonString = JSON.stringify(cache, null, 2);
//     fs.writeFileSync(SHOPIFY_CACHE_FILE, jsonString);
//     console.log("💾 Shopify image cache saved");
//   } catch (error) {
//     console.error("❌ Failed to save Shopify cache:", error.message);
//   }
// }

// /**
//  * Check if image already exists in Shopify cache
//  * @param {string} cloudinaryUrl - Cloudinary URL to check
//  * @returns {Object|null} Shopify data if exists, null otherwise
//  */
// export function getCachedShopifyImage(cloudinaryUrl) {
//   if (!cloudinaryUrl) {
//     console.warn("⚠️  getCachedShopifyImage: cloudinaryUrl is undefined");
//     return null;
//   }

//   const cache = loadShopifyCache();
//   return cache[cloudinaryUrl] || null;
// }

// /**
//  * Generate clean alt text from filename
//  * @param {string} filename - Original filename
//  * @returns {string} Clean alt text without extension
//  */
// function generateCleanAltText(filename) {
//   if (!filename) return "image";

//   // Remove file extension and replace underscores with spaces
//   return filename
//     .replace(/\.(webp|jpg|jpeg|png|gif)$/i, "")
//     .replace(/_/g, " ")
//     .trim();
// }

// /**
//  * Cache Shopify image data
//  * @param {string} cloudinaryUrl - Cloudinary URL (key)
//  * @param {Object} shopifyData - Shopify response data
//  */
// export function cacheShopifyImage(cloudinaryUrl, shopifyData) {
//   if (!cloudinaryUrl) {
//     console.error("❌ cacheShopifyImage: cloudinaryUrl is undefined");
//     return;
//   }

//   if (!shopifyData || !shopifyData.shopifyId) {
//     console.error("❌ cacheShopifyImage: shopifyData is invalid");
//     return;
//   }

//   const cache = loadShopifyCache();
//   const filename = shopifyData.filename || "unknown.webp";
//   const cleanAlt = generateCleanAltText(filename);

//   cache[cloudinaryUrl] = {
//     shopifyId: shopifyData.shopifyId,
//     filename: filename,
//     alt: cleanAlt, // Use clean alt text generated from filename, not Shopify's alt
//     status: shopifyData.status || "UPLOADED",
//     createdAt: shopifyData.createdAt || new Date().toISOString(),
//     cachedAt: new Date().toISOString(),
//   };

//   saveShopifyCache(cache);
//   console.log(
//     `💾 Cached Shopify image: ${filename} -> ${shopifyData.shopifyId} (alt: "${cleanAlt}")`
//   );
// }

// /**
//  * Get cached Shopify ID for a Cloudinary URL
//  * @param {string} cloudinaryUrl - Cloudinary URL
//  * @returns {string|null} Shopify ID if cached, null otherwise
//  */
// export function getCachedShopifyId(cloudinaryUrl) {
//   if (!cloudinaryUrl) {
//     console.warn("⚠️  getCachedShopifyId: cloudinaryUrl is undefined");
//     return null;
//   }

//   const cachedData = getCachedShopifyImage(cloudinaryUrl);
//   return cachedData?.shopifyId || null;
// }

// /**
//  * Check multiple URLs against cache
//  * @param {Array} cloudinaryUrls - Array of Cloudinary URLs
//  * @returns {Object} Object with cache status for each URL
//  */
// export function checkUrlsInShopifyCache(cloudinaryUrls) {
//   const results = {};

//   if (!Array.isArray(cloudinaryUrls)) {
//     console.warn("⚠️  checkUrlsInShopifyCache: cloudinaryUrls is not an array");
//     return results;
//   }

//   cloudinaryUrls.forEach((url) => {
//     if (!url) {
//       console.warn("⚠️  checkUrlsInShopifyCache: found undefined URL in array");
//       return;
//     }

//     const cachedData = getCachedShopifyImage(url);
//     results[url] = {
//       cached: !!cachedData,
//       shopifyId: cachedData?.shopifyId || null,
//       filename: cachedData?.filename || null,
//       cachedAt: cachedData?.cachedAt || null,
//     };
//   });

//   return results;
// }

// /**
//  * Get cache statistics
//  * @returns {Object} Cache stats
//  */
// export function getShopifyCacheStats() {
//   const cache = loadShopifyCache();
//   const urls = Object.keys(cache);

//   const stats = {
//     totalImages: urls.length,
//     categories: {
//       notes: 0,
//       lifestyle: 0,
//       seasons: 0,
//       occasions: 0,
//       other: 0,
//     },
//     oldestEntry: null,
//     newestEntry: null,
//   };

//   urls.forEach((url) => {
//     const data = cache[url];

//     // Categorize by URL pattern
//     if (url.includes("/notes/")) {
//       stats.categories.notes++;
//     } else if (url.includes("/lifestyle/")) {
//       stats.categories.lifestyle++;
//     } else if (url.includes("/seasons/")) {
//       stats.categories.seasons++;
//     } else if (url.includes("/occasions/")) {
//       stats.categories.occasions++;
//     } else {
//       stats.categories.other++;
//     }

//     // Track oldest/newest
//     const cachedAt = data.cachedAt;
//     if (cachedAt) {
//       if (!stats.oldestEntry || cachedAt < stats.oldestEntry) {
//         stats.oldestEntry = cachedAt;
//       }
//       if (!stats.newestEntry || cachedAt > stats.newestEntry) {
//         stats.newestEntry = cachedAt;
//       }
//     }
//   });

//   return stats;
// }

// /**
//  * Display cache statistics
//  */
// export function displayShopifyCacheStats() {
//   const stats = getShopifyCacheStats();

//   console.log("\n📊 Shopify Image Cache Statistics:");
//   console.log(`Total cached Shopify images: ${stats.totalImages}`);
//   console.log("Categories:");
//   Object.entries(stats.categories).forEach(([category, count]) => {
//     console.log(`  - ${category}: ${count} images`);
//   });

//   if (stats.oldestEntry) {
//     console.log(`Oldest entry: ${stats.oldestEntry}`);
//   }
//   if (stats.newestEntry) {
//     console.log(`Newest entry: ${stats.newestEntry}`);
//   }
// }

// /**
//  * Clear corrupted cache and start fresh
//  */
// export function clearShopifyCache() {
//   try {
//     if (fs.existsSync(SHOPIFY_CACHE_FILE)) {
//       const backupFile = `${SHOPIFY_CACHE_FILE}.cleared.${Date.now()}`;
//       fs.renameSync(SHOPIFY_CACHE_FILE, backupFile);
//       console.log(`🗑️  Cache cleared, backup saved as: ${backupFile}`);
//     }

//     // Create fresh empty cache
//     saveShopifyCache({});
//     console.log("✅ Fresh cache file created");
//   } catch (error) {
//     console.error("❌ Failed to clear cache:", error.message);
//   }
// }
