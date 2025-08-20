// utils/enhancedCacheManager.js - Complete image cache management system
import fs from "node:fs";
import fetch from "node-fetch";
import { getCachedImageUrl } from "./cloudinaryUploader.js";

const IMAGE_CACHE_FILE = "image_cache.json";
const SHOPIFY_CACHE_FILE = "shopify_image_cache.json";
const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;

/**
 * Load cache file with error handling
 * @param {string} cacheFile - Cache file path
 * @returns {Object} Cache object
 */
function loadCache(cacheFile) {
  try {
    if (fs.existsSync(cacheFile)) {
      const cacheData = fs.readFileSync(cacheFile, "utf8");

      if (!cacheData.trim()) {
        console.log(`📝 ${cacheFile} is empty, starting fresh`);
        return {};
      }

      try {
        return JSON.parse(cacheData);
      } catch (parseError) {
        console.warn(
          `⚠️ Corrupted ${cacheFile}, creating backup and starting fresh`
        );

        const backupFile = `${cacheFile}.backup.${Date.now()}`;
        fs.writeFileSync(backupFile, cacheData);
        console.log(`📋 Backup created: ${backupFile}`);

        return {};
      }
    }
  } catch (error) {
    console.warn(`⚠️ Failed to load ${cacheFile}:`, error.message);
  }
  return {};
}

/**
 * Save cache to file
 * @param {string} cacheFile - Cache file path
 * @param {Object} cache - Cache object to save
 */
function saveCache(cacheFile, cache) {
  try {
    if (typeof cache !== "object" || cache === null) {
      console.error(`❌ Invalid cache object for ${cacheFile}, skipping save`);
      return;
    }

    const jsonString = JSON.stringify(cache, null, 2);
    fs.writeFileSync(cacheFile, jsonString);
    console.log(`💾 ${cacheFile} saved`);
  } catch (error) {
    console.error(`❌ Failed to save ${cacheFile}:`, error.message);
  }
}

/**
 * Generate clean alt text from image name
 * @param {string} imageName - Image name
 * @returns {string} Clean alt text
 */
function generateCleanAltText(imageName) {
  if (!imageName) return "image";

  return imageName
    .replace(/\.(webp|jpg|jpeg|png|gif)$/i, "")
    .replace(/_/g, " ")
    .trim();
}

/**
 * Query all files from Shopify to build cache
 * @returns {Promise<Array>} Array of Shopify file objects
 */
async function getAllShopifyFiles() {
  console.log("🔍 Fetching all files from Shopify...");

  const query = `
    query GetAllFiles($after: String) {
      files(first: 250, after: $after) {
        pageInfo {
          hasNextPage
          endCursor
        }
        edges {
          node {
            id
            alt
            createdAt
            fileStatus
            preview {
              image {
                url
              }
            }
          }
        }
      }
    }
  `;

  let allFiles = [];
  let hasNextPage = true;
  let afterCursor = null;

  try {
    while (hasNextPage) {
      const variables = afterCursor ? { after: afterCursor } : {};

      const response = await fetch(STORE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": ACCESS_TOKEN,
        },
        body: JSON.stringify({
          query: query,
          variables: variables,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} - ${response.statusText}`);
      }

      const result = await response.json();

      if (!result.data || !result.data.files) {
        throw new Error(
          `Invalid response structure: ${JSON.stringify(result)}`
        );
      }

      const edges = result.data.files.edges || [];
      const files = edges
        .map((edge) => edge.node)
        .filter(
          (file) => file.fileStatus === "READY" && file.preview?.image?.url
        );

      allFiles = allFiles.concat(files);

      const pageInfo = result.data.files.pageInfo;
      hasNextPage = pageInfo.hasNextPage;
      afterCursor = pageInfo.endCursor;

      console.log(
        `📄 Fetched ${files.length} files (total: ${allFiles.length})`
      );
    }

    console.log(`✅ Retrieved ${allFiles.length} total files from Shopify`);
    return allFiles;
  } catch (error) {
    console.error("❌ Failed to fetch Shopify files:", error.message);
    throw error;
  }
}

/**
 * Build Shopify cache from existing files
 * @returns {Promise<Object>} Updated Shopify cache
 */
export async function buildShopifyCache() {
  console.log("🔨 Building Shopify cache from existing files...");

  try {
    const shopifyFiles = await getAllShopifyFiles();
    const shopifyCache = loadCache(SHOPIFY_CACHE_FILE);
    const imageCache = loadCache(IMAGE_CACHE_FILE);

    let newEntries = 0;
    let matchedEntries = 0;

    for (const file of shopifyFiles) {
      const alt = file.alt || "";

      // Skip files with empty, null, or "unknown" alt text
      if (
        !alt ||
        alt.toLowerCase().trim() === "unknown" ||
        alt.toLowerCase().trim() === ""
      ) {
        // console.log(
        //   `⏭️ Skipping file with invalid alt text: "${alt}" (ID: ${file.id})`
        // );
        continue;
      }

      // 1️⃣ Base name: from alt
      const imageName = alt.replace(/\s+/g, "_").trim();

      // 2️⃣ Extension: from URL
      const shopifyUrl = file.preview.image.url;
      let ext = "png"; // default fallback

      try {
        const urlPath = shopifyUrl.split("?")[0]; // remove ?v=xxx
        const urlExt = urlPath.split(".").pop().toLowerCase();

        if (["webp", "png", "jpg", "jpeg", "gif"].includes(urlExt)) {
          ext = urlExt;
        } else {
          console.warn(
            `⚠️ Unknown extension in URL for ${imageName}, using default 'png'`
          );
        }
      } catch (err) {
        console.warn(
          `⚠️ Could not parse extension for ${imageName}:`,
          err.message
        );
      }

      // 3️⃣ Final filename
      const filename = `${imageName}.${ext}`;

      // 4️⃣ Try to find matching Cloudinary URL by checking image cache
      let cloudinaryUrl = null;

      for (const [cachedImageName, cachedImageUrl] of Object.entries(
        imageCache
      )) {
        if (
          cachedImageName === imageName ||
          cachedImageName === `${imageName}.webp`
        ) {
          cloudinaryUrl = cachedImageUrl;
          break;
        }
      }

      // use the image name as key
      const cacheKey = imageName;

      // 5️⃣ Check if already cached
      if (!shopifyCache[cacheKey]) {
        shopifyCache[cacheKey] = {
          shopifyId: file.id,
          filename: filename,
          alt: alt,
          status: file.fileStatus,
          createdAt: file.createdAt,
          shopifyUrl: shopifyUrl,
          cloudinaryUrl: cloudinaryUrl,
          cachedAt: new Date().toISOString(),
          source: cloudinaryUrl ? "cloudinary_matched" : "shopify_discovered",
        };
        newEntries++;
      } else {
        matchedEntries++;
      }
    }

    // Save updated cache
    saveCache(SHOPIFY_CACHE_FILE, shopifyCache);

    console.log(
      `✅ Shopify cache built: ${newEntries} new entries, ${matchedEntries} existing`
    );
    return shopifyCache;
  } catch (error) {
    console.error("❌ Failed to build Shopify cache:", error.message);
    throw error;
  }
}

/**
 * Normalize image key from URL or imageName
 * @param {string} input - imageName or URL
 * @returns {string} normalized image name (without extension)
 */
export function normalizeImageKey(input) {
  if (!input) return "";

  // If it's a URL
  if (input.startsWith("http")) {
    const urlPath = input.split("?")[0];
    const parts = urlPath.split("/");
    const filename = parts[parts.length - 1];
    return filename.replace(/\.(webp|jpg|jpeg|png|gif)$/i, "").trim();
  }

  // Else image name or filename
  return input.replace(/\.(webp|jpg|jpeg|png|gif)$/i, "").trim();
}

/**
 * Get cached Shopify data for an image
 * @param {string} imageName - Image name or Cloudinary URL
 * @returns {Object|null} Shopify data if cached
 */
export function getCachedShopifyData(imageName) {
  const shopifyCache = loadCache(SHOPIFY_CACHE_FILE);

  const normalizedKey = normalizeImageKey(imageName);

  // Try direct lookup first (base name)
  if (shopifyCache[normalizedKey]) {
    return shopifyCache[normalizedKey];
  }

  // Try .webp version
  const webpName = `${normalizedKey}.webp`;
  if (shopifyCache[webpName]) {
    return shopifyCache[webpName];
  }

  // Try original input (just in case old key exists)
  if (shopifyCache[imageName]) {
    return shopifyCache[imageName];
  }

  return null;
}
/**
 * Get cached Shopify ID for an image
 * @param {string} imageName - Image name or Cloudinary URL
 * @returns {string|null} Shopify ID if cached
 */
export function getCachedShopifyId(imageName) {
  const cachedData = getCachedShopifyData(imageName);
  return cachedData?.shopifyId || null;
}

/**
 * Cache Shopify image data
 * @param {string} key - Cache key (image name or Cloudinary URL)
 * @param {Object} shopifyData - Shopify data to cache
 */
export function cacheShopifyData(key, shopifyData) {
  if (!key || !shopifyData?.shopifyId) {
    console.error("❌ Invalid cache data provided");
    return;
  }

  const shopifyCache = loadCache(SHOPIFY_CACHE_FILE);

  const normalizedKey = normalizeImageKey(key);

  shopifyCache[normalizedKey] = {
    shopifyId: shopifyData.shopifyId,
    filename: shopifyData.filename || `${normalizedKey}.webp`,
    alt: shopifyData.alt || generateCleanAltText(normalizedKey),
    status: shopifyData.status || "READY",
    createdAt: shopifyData.createdAt || new Date().toISOString(),
    shopifyUrl: shopifyData.shopifyUrl || null,
    cachedAt: new Date().toISOString(),
    source: shopifyData.source || "uploaded",
  };

  saveCache(SHOPIFY_CACHE_FILE, shopifyCache);
  console.log(
    `💾 Cached Shopify data: ${normalizedKey} -> ${shopifyData.shopifyId}`
  );
}

/**
 * Complete image resolution process with multi-layer caching
 * @param {string} imageName - Image name to resolve
 * @returns {Promise<Object>} Complete image data with all URLs and IDs
 */
export async function resolveImageComplete(imageName) {
  console.log(`🔍 Resolving image: ${imageName}`);

  const result = {
    imageName: imageName,
    cloudinaryUrl: null,
    shopifyId: null,
    shopifyData: null,
    source: null,
    needsGeneration: false,
    needsCloudinaryUpload: false,
    needsShopifyUpload: false,
  };

  try {
    // Step 1: Check local image cache (Cloudinary)
    const cloudinaryUrl = getCachedImageUrl(imageName);
    if (cloudinaryUrl) {
      result.cloudinaryUrl = cloudinaryUrl;
      result.source = "cloudinary_cache";
      console.log(`  ✅ Found in Cloudinary cache: ${cloudinaryUrl}`);

      // Step 2: Check Shopify cache using Cloudinary URL
      const shopifyData = getCachedShopifyData(cloudinaryUrl);
      if (shopifyData) {
        result.shopifyId = shopifyData.shopifyId;
        result.shopifyData = shopifyData;
        result.source = "both_cached";
        console.log(`  ✅ Found in Shopify cache: ${shopifyData.shopifyId}`);
        return result;
      } else {
        result.needsShopifyUpload = true;
        console.log(`  🔄 Needs Shopify upload`);
        return result;
      }
    }

    // Step 3: Check Shopify cache by image name
    const shopifyData = getCachedShopifyData(imageName);
    if (shopifyData) {
      result.shopifyId = shopifyData.shopifyId;
      result.shopifyData = shopifyData;
      result.shopifyUrl = shopifyData.shopifyUrl;
      result.source = "shopify_cache";
      console.log(`  ✅ Found in Shopify cache: ${shopifyData.shopifyId}`);

      return result;
    }

    // Step 4: Build Shopify cache if not done recently
    console.log(`  🔍 Checking if Shopify cache needs refresh...`);
    const shopifyCache = loadCache(SHOPIFY_CACHE_FILE);
    const cacheStats = Object.keys(shopifyCache);

    if (cacheStats.length === 0) {
      console.log(`  🔨 Building Shopify cache from scratch...`);
      await buildShopifyCache();

      // Re-check after building cache
      const refreshedShopifyData = getCachedShopifyData(imageName);
      if (refreshedShopifyData) {
        result.shopifyId = refreshedShopifyData.shopifyId;
        result.shopifyData = refreshedShopifyData;
        result.source = "shopify_discovered";
        console.log(
          `  ✅ Found after cache refresh: ${refreshedShopifyData.shopifyId}`
        );
        return result;
      }
    }

    // Step 5: Image needs to be generated and uploaded
    result.needsGeneration = true;
    result.needsCloudinaryUpload = true;
    result.needsShopifyUpload = true;
    result.source = "needs_generation";
    console.log(`  🔄 Image needs complete generation and upload process`);

    return result;
  } catch (error) {
    console.error(`❌ Error resolving image ${imageName}:`, error.message);
    result.source = "error";
    result.error = error.message;
    return result;
  }
}

/**
 * Batch resolve multiple images
 * @param {Array} imageNames - Array of image names to resolve
 * @returns {Promise<Object>} Object with resolution results for each image
 */
export async function resolveImagesComplete(imageNames) {
  console.log(`🔍 Batch resolving ${imageNames.length} images...`);

  const results = {};
  const needsGeneration = [];
  const needsShopifyUpload = [];
  const fullyResolved = [];

  for (const imageName of imageNames) {
    const result = await resolveImageComplete(imageName);
    results[imageName] = result;

    if (result.needsGeneration) {
      needsGeneration.push(imageName);
    } else if (result.needsShopifyUpload) {
      needsShopifyUpload.push(imageName);
    } else {
      fullyResolved.push(imageName);
    }
  }

  console.log(`📊 Batch resolution summary:`);
  console.log(`  ✅ Fully resolved: ${fullyResolved.length}`);
  console.log(`  🔄 Needs Shopify upload: ${needsShopifyUpload.length}`);
  console.log(`  🎨 Needs generation: ${needsGeneration.length}`);

  return {
    results,
    stats: {
      fullyResolved: fullyResolved.length,
      needsShopifyUpload: needsShopifyUpload.length,
      needsGeneration: needsGeneration.length,
      total: imageNames.length,
    },
    needsGeneration,
    needsShopifyUpload,
    fullyResolved,
  };
}

/**
 * Display cache statistics
 */
export function displayEnhancedCacheStats() {
  const imageCache = loadCache(IMAGE_CACHE_FILE);
  const shopifyCache = loadCache(SHOPIFY_CACHE_FILE);

  console.log("\n📊 Enhanced Cache Statistics:");
  console.log(`Cloudinary images: ${Object.keys(imageCache).length}`);
  console.log(`Shopify images: ${Object.keys(shopifyCache).length}`);

  // Count by source
  const shopifySources = {};
  Object.values(shopifyCache).forEach((item) => {
    const source = item.source || "unknown";
    shopifySources[source] = (shopifySources[source] || 0) + 1;
  });

  console.log("Shopify cache sources:");
  Object.entries(shopifySources).forEach(([source, count]) => {
    console.log(`  - ${source}: ${count}`);
  });
}

/**
 * Clean up cache by removing invalid entries
 * @returns {Promise<Object>} Cleanup results
 */
export async function cleanupShopifyCache() {
  console.log("🧹 Cleaning up Shopify cache...");

  try {
    const shopifyCache = loadCache(SHOPIFY_CACHE_FILE);
    const originalCount = Object.keys(shopifyCache).length;
    let removedCount = 0;

    // Create cleaned cache object
    const cleanedCache = {};

    for (const [key, data] of Object.entries(shopifyCache)) {
      const alt = data.alt || "";

      // Keep entries with valid alt text
      if (
        alt &&
        alt.toLowerCase().trim() !== "unknown" &&
        alt.toLowerCase().trim() !== "" &&
        alt.toLowerCase().trim() !== "image"
      ) {
        cleanedCache[key] = data;
      } else {
        console.log(`🗑️ Removing invalid entry: "${alt}" (${data.shopifyId})`);
        removedCount++;
      }
    }

    // Save cleaned cache
    saveCache(SHOPIFY_CACHE_FILE, cleanedCache);

    console.log(`✅ Cache cleanup complete:`);
    console.log(`  📊 Original entries: ${originalCount}`);
    console.log(`  🗑️ Removed: ${removedCount}`);
    console.log(`  ✅ Remaining: ${Object.keys(cleanedCache).length}`);

    return {
      success: true,
      originalCount,
      removedCount,
      remainingCount: Object.keys(cleanedCache).length,
    };
  } catch (error) {
    console.error("❌ Failed to cleanup cache:", error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Refresh Shopify cache by re-fetching all files
 * @returns {Promise<Object>} Updated cache stats
 */
export async function refreshShopifyCache() {
  console.log("🔄 Refreshing Shopify cache...");

  try {
    // First cleanup existing cache
    const cleanupResult = await cleanupShopifyCache();
    if (cleanupResult.success && cleanupResult.removedCount > 0) {
      console.log(
        `🧹 Cleaned up ${cleanupResult.removedCount} invalid entries`
      );
    }

    const updatedCache = await buildShopifyCache();
    displayEnhancedCacheStats();

    return {
      success: true,
      totalEntries: Object.keys(updatedCache).length,
      message: "Shopify cache refreshed successfully",
    };
  } catch (error) {
    console.error("❌ Failed to refresh Shopify cache:", error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}
