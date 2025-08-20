// utils/shopifyDataProcessor.js - FINAL fixed version (value FIXED)

import { uploadMultipleImagesToShopify } from "./shopifyImageUploader.js";
import { updateProductMetafields } from "./shopifyMetafieldUpdater.js";
import {
  getCachedShopifyId,
  normalizeImageKey,
} from "./enhancedCacheManager.js";
import { getCachedImageUrl } from "./cloudinaryUploader.js";
import { METAFIELD_TYPE_MAPPING } from "./shopifyMetafieldUpdater.js";

/**
 * Process generated data and upload to Shopify
 */
// export async function processAndUploadToShopify(
//   productId,
//   productTitle,
//   generatedData
// ) {
//   console.log(`\n🎯 Starting Shopify integration for: ${productTitle}`);
//   console.log(`🆔 Product ID: ${productId}`);

//   const { updatedFields, generatedImages } = generatedData;

//   // Step 1: Build imageMap and imagesToUpload
//   console.log(`\n📋 Step 1: Collecting images for upload...`);
//   const imagesToUpload = [];
//   const imageMap = new Map();

//   // Process ALL fields (season, occasion, notes...)
//   for (const [fieldName, images] of Object.entries(generatedImages)) {
//     console.log(`🔍 Processing field: ${fieldName} (${images.length} images)`);

//     imageMap.set(fieldName, []);

//     for (let i = 0; i < images.length; i++) {
//       let imageData = images[i];
//       let url = "";
//       let filename = "";
//       let alt = "";
//       let shopifyId = null;

//       // --- UNIFIED OBJECT HANDLING ---
//       if (typeof imageData === "object") {
//         url = imageData.imagePath;
//         shopifyId = imageData.shopifyId || null;
//         filename = imageData.filename;
//         alt =
//           imageData.alt ||
//           imageData.season ||
//           imageData.occasion ||
//           imageData.note ||
//           "";

//         if (fieldName === "goals_specific_notes") {
//           console.log(
//             `  🎯 [${i + 1}] Goal-specific note: ${imageData.note} (order: ${
//               imageData.order || i
//             })`
//           );
//         }
//       } else {
//         console.warn(
//           `⚠️ Unknown image data format in field ${fieldName}:`,
//           imageData
//         );
//         continue;
//       }

//       // Add to imageMap
//       imageMap.get(fieldName).push({
//         url,
//         filename,
//         alt,
//         order: imageData.order || i,
//         shopifyId,
//       });

//       // Add to upload queue if needed
//       if (!shopifyId) {
//         const alreadyInQueue = imagesToUpload.find((img) => img.url === url);
//         if (!alreadyInQueue) {
//           imagesToUpload.push({
//             url,
//             filename,
//             alt,
//             field: fieldName,
//             order: imageData.order || i,
//           });
//           console.log(`  ➕ Added for upload: ${filename}`);
//         } else {
//           console.log(`  🔄 Reusing: ${filename} (already in upload queue)`);
//         }
//       } else {
//         console.log(`  🎯 Using cached: ${filename} -> ${shopifyId}`);
//       }
//     }

//     // Sort goals_specific_notes
//     if (fieldName === "goals_specific_notes") {
//       const sorted = imageMap
//         .get(fieldName)
//         .sort((a, b) => (a.order || 0) - (b.order || 0));
//       imageMap.set(fieldName, sorted);
//       console.log(
//         `  📋 Sorted goals-specific notes order: ${sorted
//           .map((img) => img.filename)
//           .join(", ")}`
//       );
//     }
//   }

//   // Handle lifestyle image
//   if (
//     updatedFields.scent_lifestyle_image &&
//     !generatedImages.scent_lifestyle_image
//   ) {
//     const url = updatedFields.scent_lifestyle_image;
//     const filename = `${productTitle.replace(/\s+/g, "_")}_BOTTLE_W_NOTES.webp`;
//     const alt = `${productTitle} lifestyle with notes`;

//     imageMap.set("scent_lifestyle_image", [
//       { url, filename, alt, shopifyId: null },
//     ]);

//     const alreadyInQueue = imagesToUpload.find((img) => img.url === url);
//     if (!alreadyInQueue) {
//       imagesToUpload.push({
//         url,
//         filename,
//         alt,
//         field: "scent_lifestyle_image",
//       });
//       console.log(`  ➕ Added lifestyle: ${filename}`);
//     } else {
//       console.log(`  🔄 Reusing lifestyle: ${filename}`);
//     }
//   }

//   console.log(`📊 Total unique images to upload: ${imagesToUpload.length}`);

//   // Step 2: Upload images
//   console.log(`\n📤 Step 2: Uploading images to Shopify...`);
//   const uploadResults = await uploadMultipleImagesToShopify(imagesToUpload);

//   // Build URL → Shopify ID map
//   const urlToShopifyId = new Map();
//   uploadResults.forEach((result) => {
//     if (result.success) {
//       urlToShopifyId.set(result.originalUrl, result.shopifyId);
//     }
//   });

//   console.log(`✅ Created ${urlToShopifyId.size} URL-to-ID mappings`);

//   // Step 3: Prepare metafield data
//   console.log(`\n📝 Step 3: Preparing metafield data...`);
//   const metafieldData = {};

//   // Text fields
//   for (const [key, value] of Object.entries(updatedFields)) {
//     if (key === "season" || key === "occasion") {
//       continue;
//     }

//     if (key === "goals_specific_notes_description") {
//       if (typeof value === "object" && value.descriptions) {
//         metafieldData[key] = {
//           type: "text",
//           value: JSON.stringify(value.descriptions),
//         };
//         console.log(
//           `📄 Goals descriptions: ${value.descriptions.length} items in order`
//         );
//         console.log(`📋 Notes order: ${value.notesOrder.join(", ")}`);
//       } else {
//         metafieldData[key] = {
//           type: "text",
//           value: typeof value === "string" ? value : JSON.stringify(value),
//         };
//         console.log(`📄 Text field: ${key}`);
//       }
//     } else if (typeof value === "string" && !value.startsWith("http")) {
//       metafieldData[key] = {
//         type: "text",
//         value: value,
//       };
//       console.log(`📄 Text field: ${key}`);
//     }
//   }

//   // Image fields
//   for (const [fieldName, imageList] of imageMap.entries()) {
//     const fileIds = [];

//     const sortedImages =
//       fieldName === "goals_specific_notes" ? imageList : imageList;

//     for (const img of sortedImages) {
//       const shopifyId = img.shopifyId || urlToShopifyId.get(img.url);
//       if (shopifyId) {
//         fileIds.push(shopifyId);
//         if (fieldName === "goals_specific_notes") {
//           console.log(
//             `  🎯 Matched goals note: ${img.filename} -> ${shopifyId}`
//           );
//         }
//       } else {
//         console.warn(`⚠️ No Shopify ID found for: ${img.filename}`);
//       }
//     }

//     if (fileIds.length > 0) {
//       const metafieldType =
//         fieldName === "scent_lifestyle_image"
//           ? "file_reference"
//           : "list.file_reference";

//       // ✅ FIX: Use "value", not "fileIds"
//       metafieldData[fieldName] = {
//         type: metafieldType,
//         value: metafieldType === "list.file_reference" ? fileIds : fileIds[0],
//       };

//       console.log(
//         `🖼️ Image field: ${fieldName} (${fileIds.length} file${
//           fileIds.length > 1 ? "s" : ""
//         })`
//       );
//     }
//   }

//   // Step 4: Update metafields
//   console.log(`\n💾 Step 4: Updating product metafields...`);
//   const updateResult = await updateProductMetafields(productId, metafieldData);

//   // Step 5: Summary
//   console.log(`\n🎉 Shopify Integration Complete!`);
//   console.log(`📊 Summary:`);
//   console.log(
//     `  - Images uploaded: ${uploadResults.filter((r) => r.success).length}/${
//       uploadResults.length
//     }`
//   );
//   console.log(`  - Metafields updated: ${updateResult.updatedFields}`);
//   console.log(`  - Fields processed: ${updateResult.fields.join(", ")}`);

//   return {
//     success: true,
//     imagesUploaded: uploadResults.filter((r) => r.success).length,
//     metafieldsUpdated: updateResult.updatedFields,
//     uploadResults,
//     updateResult,
//   };
// }

/**
 * Process generated data and upload to Shopify
 * @param {string} productId - Shopify product ID
 * @param {string} productTitle - Product title
 * @param {Object} generatedData - All generated text and image data
 * @returns {Promise<Object>} Processing result
 */
export async function processAndUploadToShopify(
  productId,
  productTitle,
  generatedData
) {
  console.log(`\n🎯 Starting Shopify integration for: ${productTitle}`);
  console.log(`🆔 Product ID: ${productId}`);

  const { updatedFields, generatedImages } = generatedData;

  // Step 1: Build imageMap and imagesToUpload
  console.log(`\n📋 Step 1: Collecting images for upload...`);
  const imagesToUpload = [];
  const imageMap = new Map();

  // Process generatedImages first
  for (const [fieldName, images] of Object.entries(generatedImages)) {
    console.log(`🔍 Processing field: ${fieldName} (${images.length} images)`);

    imageMap.set(fieldName, []);

    for (let i = 0; i < images.length; i++) {
      const imageData = images[i];
      let url = imageData.imagePath;
      let shopifyId = imageData.shopifyId || null;
      let filename = null;
      let alt = null;

      if (imageData.season) {
        filename = imageData.filename;
        alt = `${imageData.season}`;
      } else if (imageData.occasion) {
        filename = imageData.filename;
        alt = `${imageData.occasion}`;
      } else if (imageData.note) {
        filename = imageData.filename;
        alt = `${imageData.note}`;

        if (fieldName === "goals_specific_notes") {
          console.log(
            `  🎯 [${i + 1}] Goal-specific note: ${imageData.note} (order: ${
              imageData.order || i
            })`
          );
        }
      } else {
        const urlPath = url.split("?")[0];
        const urlExt = urlPath.split(".").pop().toLowerCase();
        const validExts = ["webp", "png", "jpg", "jpeg", "gif"];
        const ext = validExts.includes(urlExt) ? urlExt : "png";

        filename = `${productTitle.replace(/\s+/g, "_")}_BOTTLE_W_NOTES.${ext}`;
        alt = `${productTitle} lifestyle with notes`;
      }

      // Add to imageMap
      imageMap.get(fieldName).push({
        url,
        filename,
        alt,
        order: imageData.order || i,
        shopifyId,
      });

      // Add to imagesToUpload only if not cached
      if (!shopifyId) {
        const alreadyInQueue = imagesToUpload.find((img) => img.url === url);
        if (!alreadyInQueue) {
          imagesToUpload.push({
            url,
            filename,
            alt,
            field: fieldName,
            order: imageData.order || i,
          });
          console.log(
            `  ➕ Added for upload: ${filename} ${
              fieldName === "goals_specific_notes"
                ? `(order: ${imageData.order || i})`
                : ""
            }`
          );
        } else {
          console.log(`  🔄 Reusing: ${filename} (already in upload queue)`);
        }
      } else {
        console.log(`  🎯 Using cached: ${filename} -> ${shopifyId}`);
      }
    }

    // Ensure order for goals_specific_notes
    if (fieldName === "goals_specific_notes") {
      const sorted = imageMap
        .get(fieldName)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      imageMap.set(fieldName, sorted);
      console.log(
        `  📋 Sorted goals-specific notes order: ${sorted
          .map((img) => img.filename)
          .join(", ")}`
      );
    }
  }

  // Handle lifestyle image if needed
  if (
    updatedFields.scent_lifestyle_image &&
    !generatedImages.scent_lifestyle_image
  ) {
    const url = updatedFields.scent_lifestyle_image;

    const urlPath = url.split("?")[0];
    const urlExt = urlPath.split(".").pop().toLowerCase();
    const validExts = ["webp", "png", "jpg", "jpeg", "gif"];
    const ext = validExts.includes(urlExt) ? urlExt : "png";

    const filename = `${productTitle.replace(
      /\s+/g,
      "_"
    )}_BOTTLE_W_NOTES.${ext}`;
    const alt = `filename`;

    imageMap.set("scent_lifestyle_image", [
      { url, filename, alt, shopifyId: null },
    ]);

    const alreadyInQueue = imagesToUpload.find((img) => img.url === url);
    if (!alreadyInQueue) {
      imagesToUpload.push({
        url,
        filename,
        alt,
        field: "scent_lifestyle_image",
      });
      console.log(`  ➕ Added lifestyle: ${filename}`);
    } else {
      console.log(`  🔄 Reusing lifestyle: ${filename}`);
    }
  }

  console.log(`📊 Total unique images to upload: ${imagesToUpload.length}`);

  // Step 2: Upload images
  console.log(`\n📤 Step 2: Uploading images to Shopify...`);
  const uploadResults = await uploadMultipleImagesToShopify(imagesToUpload);

  // Build URL → Shopify ID map
  const urlToShopifyId = new Map();
  uploadResults.forEach((result) => {
    if (result.success) {
      urlToShopifyId.set(result.originalUrl, result.shopifyId);
    }
  });

  console.log(`✅ Created ${urlToShopifyId.size} URL-to-ID mappings`);

  // Step 3: Prepare metafield data
  console.log(`\n📝 Step 3: Preparing metafield data...`);
  const metafieldData = {};

  // Add text fields
  for (const [key, value] of Object.entries(updatedFields)) {
    const metafieldType = METAFIELD_TYPE_MAPPING[key];
    if (!metafieldType) {
      console.warn(
        `⚠️ No metafield type mapping for text field: ${key}, skipping.`
      );
      continue;
    }

    if (key === "goals_specific_notes_description") {
      if (typeof value === "object" && value.descriptions) {
        metafieldData[key] = {
          type: metafieldType,
          value: value.descriptions,
        };
        console.log(
          `📄 Goals descriptions: ${value.descriptions.length} items in order`
        );
        console.log(`📋 Notes order: ${value.notesOrder.join(", ")}`);
      } else {
        metafieldData[key] = {
          type: metafieldType,
          value:
            typeof value === "string"
              ? [value]
              : Array.isArray(value)
              ? value
              : [JSON.stringify(value)],
        };
        console.log(`📄 Text field: ${key}`);
      }
    } else {
      metafieldData[key] = {
        type: metafieldType,
        value:
          metafieldType === "list.single_line_text_field" ? [value] : value,
      };
      console.log(`📄 Text field: ${key}`);
    }
  }

  // Add image fields
  for (const [fieldName, imageList] of imageMap.entries()) {
    const metafieldType = METAFIELD_TYPE_MAPPING[fieldName];
    if (!metafieldType) {
      console.warn(
        `⚠️ No metafield type mapping for image field: ${fieldName}, skipping.`
      );
      continue;
    }

    const fileIds = [];

    for (const img of imageList) {
      const shopifyId = img.shopifyId || urlToShopifyId.get(img.url);
      if (shopifyId) {
        fileIds.push(shopifyId);
        if (fieldName === "goals_specific_notes") {
          console.log(
            `  🎯 Matched goals note: ${img.filename} -> ${shopifyId}`
          );
        }
      } else {
        console.warn(`⚠️ No Shopify ID found for: ${img.filename}`);
      }
    }

    if (fileIds.length > 0) {
      metafieldData[fieldName] = {
        type: metafieldType,
        value: metafieldType === "list.file_reference" ? fileIds : fileIds[0],
      };
      console.log(
        `🖼️ Image field: ${fieldName} (${fileIds.length} files${
          fieldName === "goals_specific_notes" ? " in order" : ""
        })`
      );
    }
  }

  // Step 4: Update metafields
  console.log(`\n💾 Step 4: Updating product metafields...`);
  const updateResult = await updateProductMetafields(productId, metafieldData);

  // Step 5: Summary
  console.log(`\n🎉 Shopify Integration Complete!`);
  console.log(`📊 Summary:`);
  console.log(
    `  - Images uploaded: ${uploadResults.filter((r) => r.success).length}/${
      uploadResults.length
    }`
  );
  console.log(`  - Metafields updated: ${updateResult.updatedFields}`);
  console.log(`  - Fields processed: ${updateResult.fields.join(", ")}`);

  return {
    success: true,
    imagesUploaded: uploadResults.filter((r) => r.success).length,
    metafieldsUpdated: updateResult.updatedFields,
    uploadResults,
    updateResult,
  };
}
