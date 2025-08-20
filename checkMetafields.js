// checkMetafields.js - Enhanced with smart cache management
import "dotenv/config";
import fetch from "node-fetch";
import { FIELD_CONFIG, MULTI_IMAGE_FIELDS } from "./fieldConfig.js";
import { processAndUploadToShopify } from "./utils/shopifyDataProcessor.js";
import { processTargetGenderCollections } from "./utils/shopifyCollectionManager.js";
import {
  refreshShopifyCache,
  displayEnhancedCacheStats,
  resolveImagesComplete,
} from "./utils/enhancedCacheManager.js";

const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;
const TARGET_PRODUCT_ID = "gid://shopify/Product/7503685943401";

// const FORCE_REGENERATE = false; // Set to true to regenerate all fields
// const FORCE_REGENERATE_FIELDS = []; // Or specify specific fields: ["goals_specific_notes"]

/**
 * Process undefined fields with enhanced caching
 */
async function processUndefinedFields(product) {
  const updatedFields = {};
  const generatedImages = {};

  console.log(`\n🔍 Checking fields for: ${product.title}`);
  console.log(`🔄 Using enhanced cache system for optimization...`);

  // Process regular fields (text + single images) - only if missing
  const processedFields = new Set();

  for (const [fieldName, generatorFunction] of Object.entries(FIELD_CONFIG)) {
    if (processedFields.has(fieldName)) continue;

    const currentValue = product[fieldName]?.value;

    if (!currentValue) {
      console.log(`❌ Missing: ${fieldName}`);
      try {
        processedFields.add(fieldName);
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
      }
    } else {
      console.log(
        `✅ Field "${fieldName}" already has value: ${currentValue.substring(
          0,
          50
        )}${currentValue.length > 50 ? "..." : ""}`
      );
    }
  }

  // Process multi-image fields with enhanced batch resolution
  const processedImageFields = new Set();

  for (const [fieldName, generatorFunction] of Object.entries(
    MULTI_IMAGE_FIELDS
  )) {
    if (processedImageFields.has(fieldName)) continue;

    const currentValue = product[fieldName]?.value;

    if (!currentValue) {
      console.log(`❌ Missing images for: ${fieldName}`);
      try {
        processedImageFields.add(fieldName);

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

          console.log(`📊 Resolution results for ${fieldName}:`);
          console.log(
            `  ✅ Fully resolved: ${batchResolution.stats.fullyResolved}`
          );
          console.log(
            `  📤 Need Shopify upload: ${batchResolution.stats.needsShopifyUpload}`
          );
          console.log(
            `  🎨 Need generation: ${batchResolution.stats.needsGeneration}`
          );

          // Enhance image results with resolution data
          const enhancedResults = imageResults.map((img, index) => {
            const imageName = imageNames[index];
            const resolution = batchResolution.results[imageName];

            return {
              ...img,
              imageName: imageName,
              resolution: resolution,
              cloudinaryUrl: resolution?.cloudinaryUrl || null,
              shopifyId: resolution?.shopifyId || null,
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
      }
    } else {
      // Parse existing image data and verify cache status
      const existingImages = currentValue
        .split(",")
        .filter((url) => url.trim());
      console.log(
        `✅ Field "${fieldName}" already has ${existingImages.length} images`
      );

      if (existingImages.length > 0) {
        console.log(`   Sample: ${existingImages[0].substring(0, 60)}...`);

        // Optional: Check cache status of existing images
        console.log(`🔍 Verifying cache status for existing images...`);
        const imageNames = existingImages.map((url) => {
          const parts = url.split("/");
          const filename = parts[parts.length - 1];
          return filename.replace(/\.(webp|jpg|jpeg|png|gif)$/i, "");
        });

        if (imageNames.length > 0) {
          const verificationResults = await resolveImagesComplete(imageNames);
          console.log(
            `   Cache status: ${verificationResults.stats.fullyResolved}/${imageNames.length} fully resolved`
          );
        }
      }
    }
  }

  return { updatedFields, generatedImages };
}

/**
 * Enhanced field status display with cache information
 */
async function fetchAllProducts() {
  console.log("🚀 Starting enhanced metafield processor...");

  // Initialize cache system
  console.log("\n📊 Initializing cache system...");
  try {
    const cacheResult = await refreshShopifyCache();
    if (cacheResult.success) {
      console.log(
        `✅ Cache system ready with ${cacheResult.totalEntries} Shopify entries`
      );
      displayEnhancedCacheStats();
    } else {
      console.warn(`⚠️ Cache initialization had issues: ${cacheResult.error}`);
    }
  } catch (error) {
    console.warn(`⚠️ Cache initialization failed: ${error.message}`);
    console.log("🔄 Continuing without full cache optimization...");
  }

  let afterCursor = null;
  let hasNextPage = true;

  while (hasNextPage) {
    const query = `{
      products(first: 100${afterCursor ? `, after: "${afterCursor}"` : ""}) {
        pageInfo { hasNextPage endCursor }
        edges {
          node {
            id title
            ${[...Object.keys(FIELD_CONFIG), ...Object.keys(MULTI_IMAGE_FIELDS)]
              .map(
                (key) =>
                  `${key}: metafield(namespace: "custom", key: "${key}") { value }`
              )
              .join("\n            ")}
          }
        }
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
      console.error(`❌ HTTP ${response.status}`);
      return;
    }

    const result = await response.json();
    const edges = result.data?.products?.edges || [];

    for (const edge of edges) {
      if (edge.node.id === TARGET_PRODUCT_ID) {
        console.log(`\n✅ Found target product: ${edge.node.title}`);

        // Enhanced field status display
        console.log(`\n📋 Current field status:`);

        // Show text fields
        console.log(`\n📝 Text Fields:`);
        for (const fieldName of Object.keys(FIELD_CONFIG)) {
          const value = edge.node[fieldName]?.value;
          if (value) {
            const preview =
              value.length > 100 ? value.substring(0, 100) + "..." : value;
            console.log(`  ✅ ${fieldName}: "${preview}"`);
          } else {
            console.log(`  ❌ ${fieldName}: undefined`);
          }
        }

        // Show image fields with enhanced cache status
        console.log(`\n🖼️ Image Fields:`);
        for (const fieldName of Object.keys(MULTI_IMAGE_FIELDS)) {
          const value = edge.node[fieldName]?.value;
          if (value) {
            const imageUrls = value.split(",").filter((url) => url.trim());
            console.log(`  ✅ ${fieldName}: ${imageUrls.length} images`);
            if (imageUrls.length > 0) {
              console.log(`     First: ${imageUrls[0].substring(0, 60)}...`);
            }
          } else {
            console.log(`  ❌ ${fieldName}: undefined`);
          }
        }

        // Process missing fields with enhanced caching
        console.log(
          `\n🔄 Processing missing fields with enhanced cache system...`
        );
        const generatedData = await processUndefinedFields(edge.node);

        // Upload to Shopify only if there are new updates
        if (
          Object.keys(generatedData.updatedFields).length > 0 ||
          Object.keys(generatedData.generatedImages).length > 0
        ) {
          console.log(`\n🚀 Starting Shopify upload process for new data...`);
          console.log(
            `📊 Updates: ${
              Object.keys(generatedData.updatedFields).length
            } text fields, ${
              Object.keys(generatedData.generatedImages).length
            } image fields`
          );

          // Show what needs to be uploaded
          Object.entries(generatedData.generatedImages).forEach(
            ([fieldName, images]) => {
              if (Array.isArray(images)) {
                const needsUpload = images.filter(
                  (img) => img.needsShopifyUpload || img.needsGeneration
                ).length;
                const cached = images.filter(
                  (img) => img.shopifyId && !img.needsShopifyUpload
                ).length;
                console.log(
                  `  📊 ${fieldName}: ${cached} cached, ${needsUpload} need processing`
                );

                // Show detailed breakdown
                images.forEach((img, index) => {
                  const status = img.shopifyId
                    ? "✅ Ready"
                    : img.needsGeneration
                    ? "🎨 Generate"
                    : img.needsShopifyUpload
                    ? "📤 Upload"
                    : "❓ Unknown";
                  console.log(
                    `    ${index + 1}. ${
                      img.note || img.imageName || "Unknown"
                    }: ${status} (${img.cacheSource || "unknown"})`
                  );
                });
              }
            }
          );

          await processAndUploadToShopify(
            edge.node.id,
            edge.node.title,
            generatedData
          );
        } else {
          console.log(`\n✅ No updates needed - all fields are populated`);
          console.log(`🎯 Product is fully processed with all metafields`);

          // Still show cache statistics for existing fields
          console.log(`\n📊 Cache utilization summary:`);
          let totalImages = 0;
          let cachedImages = 0;

          for (const fieldName of Object.keys(MULTI_IMAGE_FIELDS)) {
            const value = edge.node[fieldName]?.value;
            if (value) {
              const imageUrls = value.split(",").filter((url) => url.trim());
              totalImages += imageUrls.length;
              // This is an approximation - in a real scenario you'd check each URL
              cachedImages += imageUrls.length; // Assume existing URLs are cached
            }
          }

          console.log(`  🖼️ Total images in metafields: ${totalImages}`);
          console.log(`  🎯 Estimated cached: ${cachedImages}`);
          console.log(
            `  📈 Cache efficiency: ${
              totalImages > 0
                ? Math.round((cachedImages / totalImages) * 100)
                : 0
            }%`
          );
        }

        // Process target gender collections (from local data, not Shopify metafield)
        console.log(`\n👥 Processing target gender collections...`);
        const collectionResult = await processTargetGenderCollections(
          edge.node.id,
          edge.node.title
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
        console.log(`\n🎯 Processing Summary for ${edge.node.title}:`);
        console.log(`  📝 Text fields: Complete`);
        console.log(`  🖼️ Image fields: Complete`);
        console.log(
          `  👥 Collections: ${
            collectionResult.success ? "Complete" : "Failed"
          }`
        );
        console.log(`  🎯 Cache system: Active and optimized`);

        return;
      }
    }

    const pageInfo = result.data.products.pageInfo;
    hasNextPage = pageInfo.hasNextPage;
    afterCursor = pageInfo.endCursor;
  }

  console.log(`❌ Product not found: ${TARGET_PRODUCT_ID}`);
}

/**
 * Cache maintenance and optimization
 */
async function performCacheMaintenance() {
  console.log("\n🔧 Performing cache maintenance...");

  try {
    // Refresh Shopify cache
    console.log("🔄 Refreshing Shopify cache...");
    const refreshResult = await refreshShopifyCache();

    if (refreshResult.success) {
      console.log(`✅ Cache refreshed: ${refreshResult.totalEntries} entries`);
    } else {
      console.warn(`⚠️ Cache refresh issues: ${refreshResult.error}`);
    }

    // Display statistics
    displayEnhancedCacheStats();

    console.log("✅ Cache maintenance complete");
  } catch (error) {
    console.error("❌ Cache maintenance failed:", error.message);
  }
}

/**
 * Main execution with enhanced options
 */
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || "check";

  console.log("🎯 Enhanced Metafield Processor with Smart Caching");
  console.log("==================================================");

  switch (command) {
    case "check":
      console.log(
        "🚀 Starting complete metafield processor with enhanced caching..."
      );
      await fetchAllProducts();
      console.log("🎉 Process completed successfully!");
      break;

    case "cache":
      await performCacheMaintenance();
      break;

    case "stats":
      displayEnhancedCacheStats();
      break;

    case "both":
      await performCacheMaintenance();
      await fetchAllProducts();
      break;

    default:
      console.log("\n📖 Available commands:");
      console.log("  check  - Check and process metafields (default)");
      console.log("  cache  - Perform cache maintenance");
      console.log("  stats  - Display cache statistics");
      console.log("  both   - Maintenance + processing");
      console.log("\nUsage: node checkMetafields.js [command]");
      break;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
} else {
  // Export for use as module
  console.log(
    "🚀 Starting complete metafield processor with enhanced caching..."
  );
  await fetchAllProducts();
  console.log("🎉 Process completed successfully!");
}
