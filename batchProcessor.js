// batchProcessor.js - Process individual products with metafield updates
import "dotenv/config";
import fetch from "node-fetch";
import { FIELD_CONFIG, MULTI_IMAGE_FIELDS } from "./fieldConfig.js";
import { processAndUploadToShopify } from "./utils/shopifyDataProcessor.js";
import { processTargetGenderCollections } from "./utils/shopifyCollectionManager.js";
import {
  refreshShopifyCache,
  resolveImagesComplete,
} from "./utils/enhancedCacheManager.js";

const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;

// Cache initialization flag to avoid multiple initializations
let cacheInitialized = false;

/**
 * Initialize cache system (only once per session)
 */
async function initializeCacheSystem() {
  if (cacheInitialized) {
    return;
  }

  console.log("📊 Initializing cache system...");
  try {
    const cacheResult = await refreshShopifyCache();
    if (cacheResult.success) {
      console.log(
        `✅ Cache system ready with ${cacheResult.totalEntries} Shopify entries`
      );
      cacheInitialized = true;
    } else {
      console.warn(`⚠️ Cache initialization had issues: ${cacheResult.error}`);
    }
  } catch (error) {
    console.warn(`⚠️ Cache initialization failed: ${error.message}`);
    console.log("🔄 Continuing without full cache optimization...");
  }
}

/**
 * Fetch current metafields for a specific product
 */
async function fetchProductMetafields(productId) {
  const query = `{
    product(id: "${productId}") {
      id
      title
      ${[...Object.keys(FIELD_CONFIG), ...Object.keys(MULTI_IMAGE_FIELDS)]
        .map(
          (key) =>
            `${key}: metafield(namespace: "custom", key: "${key}") { value }`
        )
        .join("\n      ")}
    }
  }`;

  const response = await fetch(STORE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": ACCESS_TOKEN,
    },
    body: JSON.stringify({ query }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const result = await response.json();

  if (result.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(result.errors)}`);
  }

  return result.data?.product;
}

/**
 * Process undefined fields for a product
 */
async function processUndefinedFields(product) {
  const updatedFields = {};
  const generatedImages = {};

  console.log(`🔍 Checking missing fields for: ${product.title}`);

  // Track field status
  let missingTextFields = 0;
  let missingImageFields = 0;
  let totalTextFields = Object.keys(FIELD_CONFIG).length;
  let totalImageFields = Object.keys(MULTI_IMAGE_FIELDS).length;

  // Process regular fields (text + single images) - only if missing
  for (const [fieldName, generatorFunction] of Object.entries(FIELD_CONFIG)) {
    const currentValue = product[fieldName]?.value;

    if (!currentValue) {
      missingTextFields++;
      console.log(`❌ Missing: ${fieldName}`);
      try {
        const result = await generatorFunction(product.title);

        if (Array.isArray(result)) {
          generatedImages[fieldName] = result;
          updatedFields[fieldName] = result
            .map((item) => item.imagePath)
            .join(",");
          console.log(`✅ Generated ${result.length} images for: ${fieldName}`);
        } else {
          updatedFields[fieldName] = result;
          console.log(`✅ Generated: ${fieldName}`);
        }
      } catch (error) {
        console.error(`❌ Error with ${fieldName}:`, error.message);
        throw error; // Re-throw to mark product as failed
      }
    } else {
      console.log(`✅ Field "${fieldName}" already populated`);
    }
  }

  // Process multi-image fields with enhanced batch resolution
  for (const [fieldName, generatorFunction] of Object.entries(
    MULTI_IMAGE_FIELDS
  )) {
    const currentValue = product[fieldName]?.value;

    if (!currentValue) {
      missingImageFields++;
      console.log(`❌ Missing images for: ${fieldName}`);
      try {
        // Generate images first
        const imageResults = await generatorFunction(product.title);
        console.log(
          `✅ Generated ${imageResults.length} images for: ${fieldName}`
        );

        // Extract image names for batch resolution
        const imageNames = imageResults
          .map((img) =>
            img.imagePath
              ? img.imagePath.replace(/\.(webp|jpg|jpeg|png|gif)$/i, "")
              : img.note?.replace(/\s+/g, "_")
          )
          .filter(Boolean);

        if (imageNames.length > 0) {
          console.log(
            `🔍 Batch resolving ${imageNames.length} images for ${fieldName}...`
          );

          // Use enhanced cache system to resolve images
          const batchResolution = await resolveImagesComplete(imageNames);

          // Enhance image results with resolution data
          const enhancedResults = imageResults.map((img, index) => {
            const imageName = imageNames[index];
            const resolution = batchResolution.results[imageName];

            // For cached Shopify images, use the shopifyId directly
            let finalImagePath = img.imagePath;
            let finalShopifyId = resolution?.shopifyId || null;

            // If we have a cached Shopify image but no cloudinary URL, use the shopify URL or ID
            if (resolution?.shopifyId && !resolution?.cloudinaryUrl) {
              // Use the shopify URL from cache if available, otherwise keep original imagePath
              finalImagePath =
                resolution?.shopifyData?.shopifyUrl || img.imagePath;
              finalShopifyId = resolution.shopifyId;
            }

            return {
              ...img,
              imagePath: finalImagePath,
              imageName: imageName,
              resolution: resolution,
              cloudinaryUrl: resolution?.cloudinaryUrl || null,
              shopifyId: finalShopifyId,
              needsGeneration: resolution?.needsGeneration || false,
              needsShopifyUpload: resolution?.needsShopifyUpload || false,
              cacheSource: resolution?.source || "unknown",
            };
          });

          generatedImages[fieldName] = enhancedResults;
        } else {
          generatedImages[fieldName] = imageResults;
        }
      } catch (error) {
        console.error(
          `❌ Error generating images for ${fieldName}:`,
          error.message
        );
        throw error; // Re-throw to mark product as failed
      }
    } else {
      const existingImages = currentValue
        .split(",")
        .filter((url) => url.trim());
      console.log(
        `✅ Field "${fieldName}" already has ${existingImages.length} images`
      );
    }
  }

  // Log processing summary
  console.log(`📊 Field Status Summary:`);
  console.log(
    `   📝 Text fields: ${
      totalTextFields - missingTextFields
    }/${totalTextFields} complete`
  );
  console.log(
    `   🖼️ Image fields: ${
      totalImageFields - missingImageFields
    }/${totalImageFields} complete`
  );

  const hasUpdates =
    Object.keys(updatedFields).length > 0 ||
    Object.keys(generatedImages).length > 0;

  return {
    updatedFields,
    generatedImages,
    hasUpdates,
    stats: {
      missingTextFields,
      missingImageFields,
      totalTextFields,
      totalImageFields,
    },
  };
}

/**
 * Process metafields for a single product
 */
export async function processProductMetafields(matchingProduct) {
  try {
    // Initialize cache system once
    await initializeCacheSystem();

    console.log(`\n🎯 Processing: ${matchingProduct.title}`);
    console.log(`📋 Product ID: ${matchingProduct.id}`);

    // Fetch current product metafields
    const productWithMetafields = await fetchProductMetafields(
      matchingProduct.id
    );

    if (!productWithMetafields) {
      throw new Error("Product not found in Shopify");
    }

    // Process missing fields
    const generatedData = await processUndefinedFields(productWithMetafields);

    // Upload to Shopify only if there are new updates
    if (generatedData.hasUpdates) {
      console.log(`🚀 Uploading new data to Shopify...`);
      console.log(
        `📊 Updates: ${
          Object.keys(generatedData.updatedFields).length
        } text fields, ${
          Object.keys(generatedData.generatedImages).length
        } image fields`
      );

      await processAndUploadToShopify(
        matchingProduct.id,
        matchingProduct.title,
        generatedData
      );
    } else {
      console.log(`✅ No updates needed - all fields are already populated`);
    }

    // Process target gender collections
    console.log(`👥 Processing target gender collections...`);
    const collectionResult = await processTargetGenderCollections(
      matchingProduct.id,
      matchingProduct.title
    );

    if (collectionResult.success) {
      if (collectionResult.addedToCollections > 0) {
        console.log(
          `🎉 Added to ${collectionResult.addedToCollections} new collections`
        );
      } else {
        console.log(`✅ Already in all target collections`);
      }
    } else {
      console.log(
        `❌ Collection assignment failed: ${
          collectionResult.error || collectionResult.message
        }`
      );
    }

    // Final summary
    console.log(`✅ Successfully processed: ${matchingProduct.title}`);
    console.log(
      `   📝 Text fields: ${
        generatedData.stats.totalTextFields -
        generatedData.stats.missingTextFields
      }/${generatedData.stats.totalTextFields} complete`
    );
    console.log(
      `   🖼️ Image fields: ${
        generatedData.stats.totalImageFields -
        generatedData.stats.missingImageFields
      }/${generatedData.stats.totalImageFields} complete`
    );
    console.log(`   👥 Collections: ${collectionResult.success ? "✅" : "❌"}`);

    return {
      success: true,
      productId: matchingProduct.id,
      productTitle: matchingProduct.title,
      updates: generatedData.hasUpdates,
      collections: collectionResult.success,
    };
  } catch (error) {
    console.error(
      `❌ Failed to process ${matchingProduct.title}:`,
      error.message
    );
    return {
      success: false,
      productId: matchingProduct.id,
      productTitle: matchingProduct.title,
      error: error.message,
    };
  }
}
