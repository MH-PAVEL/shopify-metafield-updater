// utils/goalsNotesManager.js - Enhanced with smart caching
import {
  generateGoalsSpecificNotes,
  generateGoalsSpecificNotesDescription,
} from "../generators/goalsSpecificManager.js";
import { getCachedImageUrl } from "./cloudinaryUploader.js";
import {
  resolveImageComplete,
  getCachedShopifyId,
  resolveImagesComplete,
} from "./enhancedCacheManager.js";

/**
 * Get complete goals-specific notes data with enhanced caching
 * @param {string} productTitle - Product title
 * @returns {Promise<Object>} Complete goals notes data with smart cache resolution
 */
export async function getGoalsSpecificNotesWithImages(productTitle) {
  console.log(
    `🎯 Getting complete goals-specific notes data for: ${productTitle}`
  );

  try {
    // Get LLM analysis of selected notes
    const analysis = await generateGoalsSpecificNotes(productTitle);
    const descriptions = await generateGoalsSpecificNotesDescription(
      productTitle
    );

    console.log(
      `🎯 Found ${analysis.selected_notes.length} goal-specific notes`
    );
    console.log(`📝 Found ${descriptions.length} descriptions`);

    // Prepare image names for batch resolution
    const imageNames = analysis.selected_notes.map((noteData) =>
      noteData.note.replace(/\s+/g, "_")
    );

    // Use enhanced cache system to resolve all images at once
    console.log(
      `🔍 Resolving ${imageNames.length} images with smart caching...`
    );
    const batchResolution = await resolveImagesComplete(imageNames);

    // Combine data with resolved image information
    const notesWithImagesAndDescriptions = [];

    for (let i = 0; i < analysis.selected_notes.length; i++) {
      const noteData = analysis.selected_notes[i];
      const description = descriptions[i] || {};
      const imageName = imageNames[i];
      const resolution = batchResolution.results[imageName];

      const noteInfo = {
        note: noteData.note,
        type: noteData.type,
        reasoning: noteData.reasoning,
        description:
          description.description ||
          `${noteData.note} enhances the fragrance goals.`,
        imageName: `${imageName}.webp`,
        order: i,

        // Enhanced cache resolution data
        imageUrl: resolution?.cloudinaryUrl || null,
        shopifyId: resolution?.shopifyId || null,
        cached: resolution?.source?.includes("cache") || false,
        shopifyCached: !!resolution?.shopifyId,
        needsGeneration: resolution?.needsGeneration || false,
        needsShopifyUpload: resolution?.needsShopifyUpload || false,
        resolution: resolution,
      };

      console.log(`  ${i + 1}. ${noteInfo.note}:`);
      console.log(`     Source: ${resolution?.source || "unknown"}`);
      console.log(`     Cloudinary: ${noteInfo.imageUrl ? "✅" : "❌"}`);
      console.log(`     Shopify: ${noteInfo.shopifyId ? "✅" : "❌"}`);
      console.log(
        `     Needs: ${resolution?.needsGeneration ? "Generation" : ""} ${
          resolution?.needsShopifyUpload ? "Shopify Upload" : ""
        }`
      );

      notesWithImagesAndDescriptions.push(noteInfo);
    }

    // Sort by order to ensure consistency
    notesWithImagesAndDescriptions.sort((a, b) => a.order - b.order);

    // Calculate statistics
    const stats = {
      total: notesWithImagesAndDescriptions.length,
      fullyResolved: notesWithImagesAndDescriptions.filter(
        (n) => n.shopifyId && n.imageUrl
      ).length,
      needsGeneration: notesWithImagesAndDescriptions.filter(
        (n) => n.needsGeneration
      ).length,
      needsShopifyUpload: notesWithImagesAndDescriptions.filter(
        (n) => n.needsShopifyUpload
      ).length,
      cached: notesWithImagesAndDescriptions.filter((n) => n.cached).length,
    };

    console.log(`\n🎯 Goals-specific notes processing complete:`);
    console.log(`  📊 Total: ${stats.total} notes`);
    console.log(`  ✅ Fully resolved: ${stats.fullyResolved}`);
    console.log(`  🎨 Needs generation: ${stats.needsGeneration}`);
    console.log(`  📤 Needs Shopify upload: ${stats.needsShopifyUpload}`);
    console.log(`  🎯 From cache: ${stats.cached}`);

    return {
      product: productTitle,
      goals: analysis.goals,
      total_notes: notesWithImagesAndDescriptions.length,
      notes_with_images: notesWithImagesAndDescriptions,
      stats: stats,
      batch_resolution: batchResolution,
      shopify_format: {
        notes_list: notesWithImagesAndDescriptions
          .map((n) => n.note)
          .join(", "),
        descriptions_array: JSON.stringify(
          notesWithImagesAndDescriptions.map((n) => n.description)
        ),
        image_urls: notesWithImagesAndDescriptions
          .map((n) => n.imageUrl)
          .filter(Boolean),
        shopify_ids: notesWithImagesAndDescriptions
          .map((n) => n.shopifyId)
          .filter(Boolean),
        ordered_shopify_ids: notesWithImagesAndDescriptions.map(
          (n) => n.shopifyId || null
        ),
      },
    };
  } catch (error) {
    console.error(`❌ Failed to get goals-specific notes data:`, error.message);
    throw error;
  }
}

/**
 * Get goals-specific notes Shopify IDs with smart resolution
 * @param {string} productTitle - Product title
 * @returns {Promise<Array>} Array of Shopify IDs in correct order
 */
export async function getGoalsSpecificNotesShopifyIds(productTitle) {
  try {
    const data = await getGoalsSpecificNotesWithImages(productTitle);

    // Return only the IDs that exist, maintaining order
    const shopifyIds = data.shopify_format.ordered_shopify_ids.filter(Boolean);

    console.log(
      `🎯 Goals-specific notes Shopify IDs (${shopifyIds.length} resolved):`
    );

    data.notes_with_images.forEach((note, index) => {
      if (note.shopifyId) {
        console.log(
          `  ✅ ${index + 1}. ${note.note}: ${note.shopifyId} (${
            note.resolution?.source || "unknown"
          })`
        );
      } else {
        console.log(`  ❌ ${index + 1}. ${note.note}: Not available`);
      }
    });

    if (data.stats.needsGeneration > 0 || data.stats.needsShopifyUpload > 0) {
      console.log(
        `\n⚠️  Warning: ${data.stats.needsGeneration} images need generation, ${data.stats.needsShopifyUpload} need Shopify upload`
      );
      console.log(
        `   Complete the image generation and upload pipeline for full resolution`
      );
    }

    return shopifyIds;
  } catch (error) {
    console.error(
      `❌ Failed to get goals-specific notes Shopify IDs:`,
      error.message
    );
    throw error;
  }
}

/**
 * Process missing images for goals-specific notes
 * @param {string} productTitle - Product title
 * @returns {Promise<Object>} Processing results with needed actions
 */
export async function processGoalsSpecificNotesImages(productTitle) {
  console.log(
    `🔄 Processing missing images for goals-specific notes: ${productTitle}`
  );

  try {
    const data = await getGoalsSpecificNotesWithImages(productTitle);

    const processingPlan = {
      product: productTitle,
      needsGeneration: [],
      needsShopifyUpload: [],
      fullyResolved: [],
      errors: [],
    };

    data.notes_with_images.forEach((note, index) => {
      if (note.needsGeneration) {
        processingPlan.needsGeneration.push({
          index: index + 1,
          note: note.note,
          imageName: note.imageName,
        });
      } else if (note.needsShopifyUpload) {
        processingPlan.needsShopifyUpload.push({
          index: index + 1,
          note: note.note,
          imageName: note.imageName,
          cloudinaryUrl: note.imageUrl,
        });
      } else if (note.shopifyId) {
        processingPlan.fullyResolved.push({
          index: index + 1,
          note: note.note,
          shopifyId: note.shopifyId,
        });
      } else {
        processingPlan.errors.push({
          index: index + 1,
          note: note.note,
          error: "Unknown resolution state",
        });
      }
    });

    console.log(`\n📋 Processing Plan for ${productTitle}:`);
    console.log(`  ✅ Fully resolved: ${processingPlan.fullyResolved.length}`);
    console.log(
      `  🎨 Need generation: ${processingPlan.needsGeneration.length}`
    );
    console.log(
      `  📤 Need Shopify upload: ${processingPlan.needsShopifyUpload.length}`
    );
    console.log(`  ❌ Errors: ${processingPlan.errors.length}`);

    if (processingPlan.needsGeneration.length > 0) {
      console.log(`\n🎨 Images needing generation:`);
      processingPlan.needsGeneration.forEach((item) => {
        console.log(`  ${item.index}. ${item.note} -> ${item.imageName}`);
      });
    }

    if (processingPlan.needsShopifyUpload.length > 0) {
      console.log(`\n📤 Images needing Shopify upload:`);
      processingPlan.needsShopifyUpload.forEach((item) => {
        console.log(`  ${item.index}. ${item.note} -> ${item.cloudinaryUrl}`);
      });
    }

    return processingPlan;
  } catch (error) {
    console.error(
      `❌ Failed to process goals-specific notes images:`,
      error.message
    );
    throw error;
  }
}

/**
 * Display enhanced goals-specific notes report
 * @param {string} productTitle - Product title
 */
export async function displayGoalsNotesReport(productTitle) {
  try {
    const data = await getGoalsSpecificNotesWithImages(productTitle);

    console.log(
      `\n🎯 Enhanced Goals-Specific Notes Report for: ${data.product}`
    );
    console.log(`Primary Goals: ${data.goals.join(", ")}`);
    console.log(`Selected Notes: ${data.total_notes}`);

    // Display statistics
    console.log(`\n📊 Resolution Statistics:`);
    console.log(
      `  ✅ Fully resolved: ${data.stats.fullyResolved}/${data.stats.total}`
    );
    console.log(`  🎯 From cache: ${data.stats.cached}/${data.stats.total}`);
    console.log(`  🎨 Needs generation: ${data.stats.needsGeneration}`);
    console.log(`  📤 Needs Shopify upload: ${data.stats.needsShopifyUpload}`);

    console.log(`\n📋 Detailed Notes Analysis:`);
    data.notes_with_images.forEach((note, index) => {
      console.log(`\n  ${index + 1}. ${note.note} (${note.type} note)`);
      console.log(`     Reasoning: ${note.reasoning}`);
      console.log(`     Description: ${note.description}`);
      console.log(`     Resolution: ${note.resolution?.source || "unknown"}`);

      const status = note.shopifyId
        ? "✅ Ready"
        : note.needsGeneration
        ? "🎨 Needs generation"
        : "📤 Needs upload";
      console.log(`     Status: ${status}`);

      if (note.imageUrl) {
        console.log(`     Cloudinary: ✅ ${note.imageUrl.substring(0, 60)}...`);
      } else {
        console.log(`     Cloudinary: ❌ Not available`);
      }

      if (note.shopifyId) {
        console.log(`     Shopify: ✅ ${note.shopifyId}`);
      } else {
        console.log(`     Shopify: ❌ Not uploaded`);
      }
    });

    console.log(`\n📦 Shopify Integration Data:`);
    console.log(`Notes List: ${data.shopify_format.notes_list}`);
    console.log(
      `Descriptions: ${data.shopify_format.descriptions_array.substring(
        0,
        100
      )}...`
    );
    console.log(
      `Available Image URLs: ${data.shopify_format.image_urls.length}`
    );
    console.log(
      `Available Shopify IDs: ${data.shopify_format.shopify_ids.length}`
    );

    if (data.shopify_format.shopify_ids.length > 0) {
      console.log(
        `Ready Shopify IDs: ${data.shopify_format.shopify_ids.join(", ")}`
      );
    }

    // Show next steps if needed
    if (data.stats.needsGeneration > 0 || data.stats.needsShopifyUpload > 0) {
      console.log(`\n🔄 Next Steps:`);
      if (data.stats.needsGeneration > 0) {
        console.log(
          `  1. Generate ${data.stats.needsGeneration} missing images`
        );
      }
      if (data.stats.needsShopifyUpload > 0) {
        console.log(
          `  2. Upload ${data.stats.needsShopifyUpload} images to Shopify`
        );
      }
      console.log(`  3. Re-run this report to verify completion`);
    }
  } catch (error) {
    console.error(`❌ Failed to generate enhanced report:`, error.message);
  }
}
