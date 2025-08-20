// utils/shopifyImageUploader.js - Final Enhanced with flexible filename + proper caching
import fetch from "node-fetch";
import {
  getCachedShopifyData,
  cacheShopifyData,
  resolveImageComplete,
} from "./enhancedCacheManager.js";

const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;

/**
 * Generate clean alt text from filename
 */
function generateCleanAltText(filename) {
  return filename
    .replace(/\.(webp|jpg|jpeg|png|gif)$/i, "")
    .replace(/_/g, " ")
    .trim();
}

/**
 * Upload single image to Shopify with enhanced caching
 */
export async function uploadImageToShopify(imageUrl, filename, alt = null) {
  console.log(`📤 Processing upload for: ${filename}`);
  console.log(`🔗 Source URL: ${imageUrl}`);

  // Check if already cached
  //remove extension from filename
  let fileNameKey = filename.replace(/\.(webp|jpg|jpeg|png|gif)$/i, "");
  const cachedShopifyData = getCachedShopifyData(fileNameKey);
  // console.log("cachedShopifyData", cachedShopifyData);

  if (cachedShopifyData) {
    console.log(
      `🎯 Using cached Shopify image: ${filename} -> ${cachedShopifyData.shopifyId}`
    );
    return {
      shopifyId: cachedShopifyData.shopifyId,
      filename: cachedShopifyData.filename || filename,
      alt: cachedShopifyData.alt,
      status: cachedShopifyData.status,
      createdAt: cachedShopifyData.createdAt,
      originalUrl: imageUrl,
      cached: true,
      source: "cache",
    };
  }

  // Generate clean alt if needed
  const cleanAlt = generateCleanAltText(filename);

  const mutation = `
    mutation FileCreate($files: [FileCreateInput!]!) {
      fileCreate(files: $files) {
        files {
          id
          fileStatus
          alt
          createdAt
          preview {
            image {
              url
            }
          }
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const variables = {
    files: [
      {
        originalSource: imageUrl,
        contentType: "IMAGE",
        alt: cleanAlt,
        filename: filename,
      },
    ],
  };

  try {
    console.log(`🔄 Making GraphQL request to Shopify for ${filename}...`);

    const response = await fetch(STORE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": ACCESS_TOKEN,
      },
      body: JSON.stringify({
        query: mutation,
        variables: variables,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} - ${response.statusText}`);
    }

    const result = await response.json();

    if (!result.data || !result.data.fileCreate) {
      throw new Error(`Invalid GraphQL response: ${JSON.stringify(result)}`);
    }

    if (result.data.fileCreate.userErrors.length > 0) {
      throw new Error(
        `Shopify upload failed: ${result.data.fileCreate.userErrors[0].message}`
      );
    }

    const uploadedFile = result.data.fileCreate.files[0];
    console.log(`✅ Uploaded to Shopify: ${filename}`);
    console.log(`📋 Shopify File ID: ${uploadedFile.id}`);
    console.log(`📊 File Status: ${uploadedFile.fileStatus}`);

    const shopifyData = {
      shopifyId: uploadedFile.id,
      filename: filename,
      alt: cleanAlt,
      status: uploadedFile.fileStatus,
      createdAt: uploadedFile.createdAt,
      shopifyUrl: uploadedFile.preview?.image?.url || null,
      source: "uploaded",
    };

    // Cache using BASE URL
    cacheShopifyData(fileNameKey, shopifyData);

    return {
      ...shopifyData,
      originalUrl: imageUrl,
      cached: false,
      source: "upload",
    };
  } catch (error) {
    console.error(`❌ Failed to upload ${filename} to Shopify:`, error.message);
    throw error;
  }
}

/**
 * Smart upload with complete resolution process
 */
export async function smartUploadImage(imageName) {
  console.log(`🤖 Smart upload processing: ${imageName}`);

  try {
    const resolution = await resolveImageComplete(imageName);

    // Get correct extension
    const urlPath = resolution.shopifyUrl || resolution.cloudinaryUrl;
    const basePath = urlPath.split("?")[0];
    const urlExt = basePath.split(".").pop().toLowerCase();
    const validExts = ["webp", "png", "jpg", "jpeg", "gif"];
    const ext = validExts.includes(urlExt) ? urlExt : "png";

    const filename = `${imageName}.${ext}`;

    // CASE 1 - Both cached
    if (
      resolution.source === "both_cached" ||
      resolution.source === "shopify_discovered"
    ) {
      console.log(`✅ Image fully resolved from cache: ${imageName}`);
      return {
        success: true,
        shopifyId: resolution.shopifyId,
        cloudinaryUrl: resolution.cloudinaryUrl,
        filename: filename,
        alt: resolution.shopifyData?.alt || generateCleanAltText(filename),
        source: "cache",
        cached: true,
      };
    }

    // CASE 2 - Cloudinary needs Shopify upload
    if (
      resolution.source === "cloudinary_cache" &&
      resolution.needsShopifyUpload
    ) {
      console.log(
        `🔄 Uploading cached Cloudinary image to Shopify: ${imageName}`
      );

      const result = await uploadImageToShopify(
        resolution.cloudinaryUrl,
        filename
      );

      return {
        success: true,
        shopifyId: result.shopifyId,
        cloudinaryUrl: resolution.cloudinaryUrl,
        filename: result.filename,
        alt: result.alt,
        source: "cloudinary_to_shopify",
        cached: false,
      };
    }

    // CASE 3 - Shopify only
    if (resolution.source === "shopify_cache") {
      console.log(`✅ Image found in Shopify cache: ${imageName}`);
      return {
        success: true,
        shopifyId: resolution.shopifyId,
        cloudinaryUrl: null,
        filename: resolution.shopifyData?.filename || filename,
        alt: resolution.shopifyData?.alt || generateCleanAltText(filename),
        source: "shopify_cache",
        cached: true,
      };
    }

    // CASE 4 - Needs generation (not handled here)
    if (resolution.needsGeneration) {
      throw new Error(
        `Image ${imageName} needs generation - should be handled by image generation pipeline`
      );
    }

    throw new Error(`Unknown resolution state for ${imageName}`);
  } catch (error) {
    console.error(`❌ Smart upload failed for ${imageName}:`, error.message);
    return {
      success: false,
      error: error.message,
      imageName: imageName,
    };
  }
}

/**
 * Upload multiple images with smart caching
 */
export async function uploadMultipleImagesToShopify(imageList) {
  console.log(
    `\n🚀 Starting smart batch upload of ${imageList.length} images...`
  );

  const results = [];
  let cached = 0;
  let uploaded = 0;
  let failed = 0;

  for (let i = 0; i < imageList.length; i++) {
    const { url, filename, alt } = imageList[i];

    try {
      console.log(
        `\n📦 [${i + 1}/${imageList.length}] Processing: ${filename}`
      );

      const result = await uploadImageToShopify(url, filename, alt);

      if (result.cached) {
        cached++;
      } else {
        uploaded++;
      }

      results.push({ success: true, ...result });
    } catch (error) {
      console.error(
        `❌ [${i + 1}/${imageList.length}] Failed: ${filename} - ${
          error.message
        }`
      );

      failed++;
      results.push({
        success: false,
        filename,
        originalUrl: url,
        error: error.message,
      });
    }
  }

  console.log(`\n📊 Smart Upload Summary:`);
  console.log(`🎯 From cache: ${cached}`);
  console.log(`📤 Newly uploaded: ${uploaded}`);
  console.log(`❌ Failed: ${failed}`);

  return results;
}

/**
 * Process image names and get Shopify IDs
 */
export async function getShopifyIdsForImages(imageNames) {
  console.log(`🔍 Getting Shopify IDs for ${imageNames.length} images...`);

  const shopifyIds = [];
  const errors = [];

  for (const imageName of imageNames) {
    try {
      const result = await smartUploadImage(imageName);

      if (result.success) {
        shopifyIds.push(result.shopifyId);
        console.log(`✅ ${imageName}: ${result.shopifyId} (${result.source})`);
      } else {
        errors.push({ imageName, error: result.error });
        console.log(`❌ ${imageName}: ${result.error}`);
      }
    } catch (error) {
      errors.push({ imageName, error: error.message });
      console.log(`❌ ${imageName}: ${error.message}`);
    }
  }

  console.log(
    `\n📋 Results: ${shopifyIds.length} IDs obtained, ${errors.length} errors`
  );

  return {
    shopifyIds,
    errors,
    success: errors.length === 0,
  };
}
