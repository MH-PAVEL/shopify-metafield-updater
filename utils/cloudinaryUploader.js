// utils/cloudinaryUploader.js
import { v2 as cloudinary } from "cloudinary";
import fs from "node:fs";
import path from "node:path";

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const IMAGE_CACHE_FILE = "image_cache.json";

/**
 * Load existing image cache
 * @returns {Object} Cache object with image URLs
 */
function loadImageCache() {
  try {
    if (fs.existsSync(IMAGE_CACHE_FILE)) {
      const cacheData = fs.readFileSync(IMAGE_CACHE_FILE, "utf8");
      return JSON.parse(cacheData);
    }
  } catch (error) {
    console.warn("⚠️  Failed to load image cache:", error.message);
  }
  return {};
}

/**
 * Save image cache to file
 * @param {Object} cache - Cache object to save
 */
function saveImageCache(cache) {
  try {
    fs.writeFileSync(IMAGE_CACHE_FILE, JSON.stringify(cache, null, 2));
    console.log("💾 Image cache saved");
  } catch (error) {
    console.error("❌ Failed to save image cache:", error.message);
  }
}

/**
 * Check if image already exists in cache
 * @param {string} imageName - Name/key of the image
 * @returns {string|null} URL if exists, null otherwise
 */
export function getCachedImageUrl(imageName) {
  const cache = loadImageCache();
  return cache[imageName] || null;
}

/**
 * Upload image to Cloudinary and cache the URL
 * @param {string} localImagePath - Path to local image file
 * @param {string} imageName - Name/key for caching (e.g., "Mint", "Fall")
 * @param {Object} options - Upload options
 * @returns {Promise<string>} Cloudinary URL
 */
export async function uploadImageToCloudinary(
  localImagePath,
  imageName,
  options = {}
) {
  const {
    folder = "perfume-images",
    transformation = {
      quality: "auto",
      format: "webp",
      width: 512,
      height: 512,
      crop: "fit", // Maintains aspect ratio while fitting within dimensions
    },
  } = options;

  try {
    // Check if already cached
    const cachedUrl = getCachedImageUrl(imageName);
    if (cachedUrl) {
      console.log(`🎯 Using cached image for: ${imageName}`);
      return cachedUrl;
    }

    console.log(`☁️  Uploading ${imageName} to Cloudinary...`);

    const result = await cloudinary.uploader.upload(localImagePath, {
      folder: folder,
      public_id: imageName,
      transformation: transformation,
      overwrite: true,
      resource_type: "image",
      eager: [
        {
          width: 512,
          height: 512,
          crop: "fit",
          quality: "auto",
          format: "webp",
        },
      ],
    });

    // Cache the URL
    const cache = loadImageCache();
    cache[imageName] = result.secure_url;
    saveImageCache(cache);

    console.log(`✅ Uploaded and cached: ${imageName}`);
    console.log(`🔗 URL: ${result.secure_url}`);

    // Clean up local file
    try {
      fs.unlinkSync(localImagePath);
      console.log(`🗑️  Cleaned up local file: ${localImagePath}`);
    } catch (cleanupError) {
      console.warn(`⚠️  Failed to cleanup local file: ${cleanupError.message}`);
    }

    return result.secure_url;
  } catch (error) {
    console.error(`❌ Failed to upload ${imageName}:`, error.message);
    throw error;
  }
}

/**
 * Upload multiple images and return their URLs with names
 * @param {Array} imageList - Array of {name, localPath} objects
 * @param {Object} options - Upload options
 * @returns {Promise<Array>} Array of {name, url} objects
 */
export async function uploadMultipleImages(imageList, options = {}) {
  const results = [];

  for (const { name, localPath } of imageList) {
    try {
      const url = await uploadImageToCloudinary(localPath, name, options);
      results.push({ name, url });
    } catch (error) {
      console.error(`❌ Failed to upload ${name}:`, error.message);
      results.push({ name, url: null, error: error.message });
    }
  }

  return results;
}

/**
 * Get cache statistics
 * @returns {Object} Cache stats
 */
export function getCacheStats() {
  const cache = loadImageCache();
  const stats = {
    totalImages: Object.keys(cache).length,
    categories: {},
  };

  // Categorize cached images
  Object.keys(cache).forEach((key) => {
    if (key.includes("_BOTTLE_W_NOTES")) {
      stats.categories.lifestyle = (stats.categories.lifestyle || 0) + 1;
    } else if (["Spring", "Summer", "Fall", "Winter"].includes(key)) {
      stats.categories.seasons = (stats.categories.seasons || 0) + 1;
    } else if (key.includes("_")) {
      stats.categories.occasions = (stats.categories.occasions || 0) + 1;
    } else {
      stats.categories.notes = (stats.categories.notes || 0) + 1;
    }
  });

  return stats;
}
