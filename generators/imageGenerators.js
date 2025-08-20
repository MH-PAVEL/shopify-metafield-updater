// generators/imageGenerators.js - Updated with enhanced caching and correct function names
import { generateImage } from "./imageCore.js";
import { findPerfumeByTitle } from "../utils/dataLoader.js";
import {
  uploadImageToCloudinary,
  getCachedImageUrl,
} from "../utils/cloudinaryUploader.js";
import { resolveImageComplete } from "../utils/enhancedCacheManager.js";

/**
 * Generate images for seasons with enhanced caching
 */
export async function generateSeasonImages(productTitle) {
  console.log(`🔄 Generating season images for: ${productTitle}`);

  const perfumeData = findPerfumeByTitle(productTitle);
  if (!perfumeData || !perfumeData.seasons) {
    throw new Error(`No season data found for ${productTitle}`);
  }

  const generatedImages = [];

  for (const season of perfumeData.seasons) {
    const imageName = season.replace(/\s+/g, "_");

    try {
      const resolution = await resolveImageComplete(imageName);

      // Derive filename from Cloudinary URL or fallback
      let finalFilename = "unknown";
      if (resolution.cloudinaryUrl) {
        const urlParts = resolution.cloudinaryUrl.split("?");
        const filePart = urlParts[0].split("/").pop();
        finalFilename = filePart || `${imageName}.webp`; // fallback if something wrong
      }

      if (resolution.shopifyId && resolution.cloudinaryUrl) {
        console.log(
          `🎯 Using fully cached season image: ${season} (${resolution.source})`
        );
        generatedImages.push({
          season,
          imagePath: resolution.cloudinaryUrl,
          filename: finalFilename,
          cached: true,
          shopifyId: resolution.shopifyId,
          resolution,
        });
        continue;
      }

      if (resolution.shopifyId && !resolution.cloudinaryUrl) {
        console.log(`🎯 Using Shopify-discovered season image: ${season}`);
        generatedImages.push({
          season,
          imagePath: resolution.shopifyUrl,
          cached: true,
          shopifyId: resolution.shopifyId,
          resolution: resolution,
        });
        continue;
      }

      if (resolution.cloudinaryUrl && !resolution.needsGeneration) {
        console.log(`🎯 Using Cloudinary cached season image: ${season}`);
        generatedImages.push({
          season,
          imagePath: resolution.cloudinaryUrl,
          filename: finalFilename,
          cached: true,
          needsShopifyUpload: resolution.needsShopifyUpload,
          resolution,
        });
        continue;
      }

      // Generate new image
      if (resolution.needsGeneration) {
        console.log(`🎨 Generating new season image: ${season}`);

        const prompt = `aesthetic image of ${season} season`;
        const filename = imageName;

        const localImagePath = await generateImage(prompt, filename, {
          systemPrompt:
            "Create a beautiful, aesthetic seasonal image with soft lighting and natural elements.",
          outputDir: "./generated_images/seasons",
        });

        const cloudinaryUrl = await uploadImageToCloudinary(
          localImagePath,
          imageName,
          {
            folder: "perfume-images/seasons",
            transformation: {
              quality: "auto",
              format: "webp",
              width: 512,
              height: 512,
              crop: "fit",
            },
          }
        );

        // Derive filename from URL
        const urlParts = cloudinaryUrl.split("?");
        const filePart = urlParts[0].split("/").pop();
        finalFilename = filePart || `${imageName}.webp`;

        generatedImages.push({
          season,
          imagePath: cloudinaryUrl,
          filename: finalFilename,
          cached: false,
          needsShopifyUpload: true,
        });
        console.log(`✅ Generated and uploaded season image: ${season}`);
      }
    } catch (error) {
      console.error(
        `❌ Failed to process season image ${season}:`,
        error.message
      );
    }
  }

  return generatedImages;
}

/**
 * Generate images for occasions with enhanced caching
 */
export async function generateOccasionImages(productTitle) {
  console.log(`🔄 Generating occasion images for: ${productTitle}`);

  const perfumeData = findPerfumeByTitle(productTitle);
  if (!perfumeData || !perfumeData.occasions) {
    throw new Error(`No occasion data found for ${productTitle}`);
  }

  const generatedImages = [];

  for (const occasion of perfumeData.occasions) {
    const imageName = occasion.replace(/\s+/g, "_");

    try {
      const resolution = await resolveImageComplete(imageName);

      // Derive filename from Cloudinary URL or fallback
      let finalFilename = "unknown";
      if (resolution.cloudinaryUrl) {
        const urlParts = resolution.cloudinaryUrl.split("?");
        const filePart = urlParts[0].split("/").pop();
        finalFilename = filePart || `${imageName}.webp`;
      }

      if (resolution.shopifyId && resolution.cloudinaryUrl) {
        console.log(
          `🎯 Using fully cached occasion image: ${occasion} (${resolution.source})`
        );
        generatedImages.push({
          occasion,
          imagePath: resolution.cloudinaryUrl,
          filename: finalFilename,
          cached: true,
          shopifyId: resolution.shopifyId,
          resolution,
        });
        continue;
      }

      if (resolution.shopifyId && !resolution.cloudinaryUrl) {
        console.log(`🎯 Using Shopify-discovered occasion image: ${occasion}`);
        generatedImages.push({
          occasion,
          imagePath: resolution.shopifyUrl,
          cached: true,
          shopifyId: resolution.shopifyId,
          resolution: resolution,
        });
        continue;
      }

      if (resolution.cloudinaryUrl && !resolution.needsGeneration) {
        console.log(`🎯 Using Cloudinary cached occasion image: ${occasion}`);
        generatedImages.push({
          occasion,
          imagePath: resolution.cloudinaryUrl,
          filename: finalFilename,
          cached: true,
          needsShopifyUpload: resolution.needsShopifyUpload,
          resolution,
        });
        continue;
      }

      // Generate new image
      if (resolution.needsGeneration) {
        console.log(`🎨 Generating new occasion image: ${occasion}`);

        const prompt = `realistic image of ${occasion}`;
        const filename = imageName;

        const localImagePath = await generateImage(prompt, filename, {
          systemPrompt:
            "Create a realistic, high-quality image that captures the essence of the occasion with professional lighting.",
          outputDir: "./generated_images/occasions",
        });

        const cloudinaryUrl = await uploadImageToCloudinary(
          localImagePath,
          imageName,
          {
            folder: "perfume-images/occasions",
            transformation: {
              quality: "auto",
              format: "webp",
              width: 512,
              height: 512,
              crop: "fit",
            },
          }
        );

        // Derive filename from URL
        const urlParts = cloudinaryUrl.split("?");
        const filePart = urlParts[0].split("/").pop();
        finalFilename = filePart || `${imageName}.webp`;

        generatedImages.push({
          occasion,
          imagePath: cloudinaryUrl,
          filename: finalFilename,
          cached: false,
          needsShopifyUpload: true,
        });
        console.log(`✅ Generated and uploaded occasion image: ${occasion}`);
      }
    } catch (error) {
      console.error(
        `❌ Failed to process occasion image ${occasion}:`,
        error.message
      );
    }
  }

  return generatedImages;
}

/**
 * Generate images for fragrance notes with enhanced caching
 */
export async function generateNotesImages(productTitle, noteType) {
  console.log(`🔄 Generating ${noteType} notes images for: ${productTitle}`);

  const perfumeData = findPerfumeByTitle(productTitle);
  if (!perfumeData) {
    throw new Error(`No perfume data found for ${productTitle}`);
  }

  const notesKey = `${noteType}_notes`;
  const notes = perfumeData[notesKey];

  if (!notes || !Array.isArray(notes)) {
    throw new Error(`No ${noteType} notes found for ${productTitle}`);
  }

  const generatedImages = [];

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    const imageName = note.replace(/\s+/g, "_");

    console.log(`🔍 Resolving image: ${note}`);

    try {
      const resolution = await resolveImageComplete(imageName);
      const shopifyUrl = resolution.shopifyId || resolution.cloudinaryUrl;

      if (!shopifyUrl) {
        console.warn(
          `⚠️ No cached image found for note: ${note}. Generating...`
        );

        const prompt = `realistic close-up flatlay of ${note}, isolated on a premium off-white background`;
        const filename = imageName;
        const localImagePath = await generateImage(prompt, filename, {
          width: 512,
          height: 512,
          outputFormat: "webp",
          systemPrompt:
            "Create a realistic, high-quality, hyper-realistic ingredient image on a light background, no text.",
          outputDir: `./generated_images`,
        });

        const cloudinaryUrl = await uploadImageToCloudinary(
          localImagePath,
          imageName,
          {
            folder: `perfume-images/notes/`,
            transformation: {
              quality: "auto",
              format: "webp",
              width: 512,
              height: 512,
              crop: "fit",
            },
          }
        );

        // Derive final filename
        let ext = "webp";
        const urlParts = cloudinaryUrl.split("?");
        const filePart = urlParts[0].split("/").pop();
        if (filePart) {
          const urlExt = filePart.split(".").pop().toLowerCase();
          if (["webp", "png", "jpg", "jpeg", "gif"].includes(urlExt)) {
            ext = urlExt;
          }
        }
        const finalFilename = `${imageName}.${ext}`;

        // Push new image into generatedImages
        generatedImages.push({
          note,
          imagePath: cloudinaryUrl,
          cached: false,
          shopifyId: null,
          order: i,
          resolution: {
            cloudinaryUrl,
            shopifyId: null,
            needsGeneration: false,
          },
          filename: finalFilename,
        });

        continue;
      }

      let ext = "png";
      try {
        const urlPath = shopifyUrl.split("?")[0];
        const urlExt = urlPath.split(".").pop().toLowerCase();
        if (["webp", "png", "jpg", "jpeg", "gif"].includes(urlExt)) {
          ext = urlExt;
        } else {
          console.warn(`⚠️ Unknown extension for ${note}, using 'png'`);
        }
      } catch (err) {
        console.warn(`⚠️ Could not parse extension for ${note}:`, err.message);
      }

      const filename = `${imageName}.${ext}`; // FINAL filename

      // FULL image object with filename
      const imageObj = {
        note,
        imagePath: shopifyUrl,
        cached: !!resolution.shopifyId,
        shopifyId: resolution.shopifyId || null,
        order: i,
        resolution: resolution,
        filename, // this was missing!
      };

      generatedImages.push(imageObj);

      if (resolution.shopifyId && resolution.cloudinaryUrl) {
        console.log(`🎯 Using fully cached note image: ${note} (both_cached)`);
      } else if (resolution.cloudinaryUrl && !resolution.needsGeneration) {
        console.log(`🎯 Using Cloudinary cached note image: ${note}`);
      } else if (resolution.needsGeneration) {
        console.log(`🎨 Needs generation for note image: ${note}`);
      }
    } catch (error) {
      console.error(`❌ Failed to process note image ${note}:`, error.message);
    }
  }

  // Sort for consistent order
  generatedImages.sort((a, b) => a.order - b.order);

  console.log(
    `✅ Generated ${generatedImages.length} ${noteType} note images:`
  );
  generatedImages.forEach((img, index) => {
    const status = img.shopifyId
      ? "✅ Ready"
      : img.cached
      ? "🎯 Cached"
      : "🎨 New";
    console.log(`  ${index + 1}. ${img.note} ${status} (${img.filename})`);
  });

  return generatedImages;
}

/**
 * Generate top notes images (correct function name for fieldConfig)
 */
export async function generateTopNotes(productTitle) {
  return await generateNotesImages(productTitle, "top");
}

/**
 * Generate middle notes images (correct function name for fieldConfig)
 */
export async function generateMiddleNotes(productTitle) {
  return await generateNotesImages(productTitle, "middle");
}

/**
 * Generate bottom notes images (correct function name for fieldConfig)
 */
export async function generateBottomNotes(productTitle) {
  return await generateNotesImages(productTitle, "bottom");
}

// Legacy function names for backward compatibility
export async function generateTopVnotesImages(productTitle) {
  return await generateTopNotes(productTitle);
}

export async function generateMiddleVnotesImages(productTitle) {
  return await generateMiddleNotes(productTitle);
}

export async function generateBottomVnotesImages(productTitle) {
  return await generateBottomNotes(productTitle);
}

/**
 * Generate scent lifestyle image with enhanced caching
 */
export async function generateScentLifestyleImage(productTitle) {
  console.log(`🔄 Generating scent lifestyle image for: ${productTitle}`);

  const perfumeData = findPerfumeByTitle(productTitle);
  if (!perfumeData) {
    throw new Error(`No perfume data found for ${productTitle}`);
  }

  // Updated filename format as requested
  const imageName = `${productTitle
    .replace(/\s+/g, "_")
    .toUpperCase()}_BOTTLE_W_NOTES`;

  // console.log("🎨 Generating new lifestyle image name: " + imageName);

  try {
    // Use enhanced cache resolution
    const resolution = await resolveImageComplete(imageName);
    // console.log("lifestyle resolution:", resolution);

    if (resolution.shopifyId && resolution.cloudinaryUrl) {
      console.log(
        `🎯 Using fully cached lifestyle image: ${productTitle} (${resolution.source})`
      );
      return resolution.cloudinaryUrl;
    }

    if (resolution.shopifyId && !resolution.cloudinaryUrl) {
      console.log(
        `🎯 Using shopify cached lifestyle image: ${productTitle} (${resolution.source})`
      );
      return resolution.shopifyId;
    }

    if (resolution.cloudinaryUrl && !resolution.needsGeneration) {
      console.log(
        `🎯 Using Cloudinary cached lifestyle image: ${productTitle}`
      );
      return resolution.cloudinaryUrl;
    }

    // Generate new image if needed
    if (resolution.needsGeneration) {
      console.log(`🎨 Generating new lifestyle image: ${productTitle}`);

      // Combine all notes for the lifestyle image
      const allNotes = [
        ...(perfumeData.top_notes || []),
        ...(perfumeData.middle_notes || []),
        ...(perfumeData.bottom_notes || []),
      ];

      const notesString = allNotes.join(", ");
      const prompt = `off-white flat-lay background. Surround with ${notesString} natural ingredients to match the fragrance. Premium, minimal, soft lighting.`;
      const filename = imageName;

      const localImagePath = await generateImage(prompt, filename, {
        systemPrompt:
          "Create a premium, minimal lifestyle image with soft lighting and natural ingredients arrangement.",
        outputDir: "./generated_images/lifestyle",
      });

      // Upload to Cloudinary with size preservation
      const cloudinaryUrl = await uploadImageToCloudinary(
        localImagePath,
        imageName,
        {
          folder: "perfume-images/lifestyle",
          transformation: {
            quality: "auto",
            format: "webp",
            width: 512,
            height: 512,
            crop: "fit",
          },
        }
      );

      console.log(
        `✅ Generated and uploaded lifestyle image for: ${productTitle}`
      );
      return cloudinaryUrl;
    }
  } catch (error) {
    console.error(
      `❌ Failed to process lifestyle image for ${productTitle}:`,
      error.message
    );
    throw error;
  }
}

/**
 * Generate goals-specific notes images with enhanced caching
 */
// export async function generateGoalsSpecificNotesImages(productTitle) {
//   console.log(`🔄 Generating goals-specific notes images for: ${productTitle}`);

//   // This function should be implemented based on your goals-specific notes logic
//   // For now, return empty array or implement your specific logic

//   try {
//     // You might want to get goals-specific notes from your LLM generators
//     // and then generate images for each note

//     // Example implementation:
//     const generatedImages = [];
//     // Add your goals-specific notes generation logic here

//     return generatedImages;
//   } catch (error) {
//     console.error(
//       `❌ Failed to generate goals-specific notes images for ${productTitle}:`,
//       error.message
//     );
//     throw error;
//   }
// }
