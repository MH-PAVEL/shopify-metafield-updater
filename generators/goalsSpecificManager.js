// generators/goalsSpecificManager.js - Updated for Grok-3-mini with enhanced caching
import { findPerfumeByTitle } from "../utils/dataLoader.js";
import { callLLM, parseLLMJsonResponse } from "../utils/llmClient.js";
import {
  getCachedImageUrl,
  uploadImageToCloudinary,
} from "../utils/cloudinaryUploader.js";
import { resolveImageComplete } from "../utils/enhancedCacheManager.js";
import { generateImage } from "./imageCore.js";

// Cache for goals analysis to ensure consistency
const goalsAnalysisCache = new Map();

/**
 * Get or generate goals-specific notes analysis (cached for consistency)
 */
async function getGoalsAnalysis(productTitle) {
  // Check cache first
  if (goalsAnalysisCache.has(productTitle)) {
    console.log(`🎯 Using cached goals analysis for: ${productTitle}`);
    return goalsAnalysisCache.get(productTitle);
  }

  console.log(`🔄 Generating new goals analysis for: ${productTitle}`);

  const perfumeData = findPerfumeByTitle(productTitle);
  if (!perfumeData) {
    throw new Error(`No perfume data found for ${productTitle}`);
  }

  // Combine all notes
  const allNotes = [
    ...(perfumeData.top_notes || []).map((note) => ({ note, type: "top" })),
    ...(perfumeData.middle_notes || []).map((note) => ({
      note,
      type: "middle",
    })),
    ...(perfumeData.bottom_notes || []).map((note) => ({ note, type: "base" })),
  ];

  const primaryGoals = perfumeData.primary_scent_goal || [];
  const scentVibes = perfumeData.scent_vibes || [];

  const systemPrompt = `You are an expert perfumer and fragrance analyst. Your task is to analyze fragrance notes and determine which ones specifically help achieve the stated scent goals.

You will receive:
1. A list of fragrance notes (top, middle, base)
2. Primary scent goals
3. Scent vibes/characteristics

Your task:
- Analyze which notes directly contribute to achieving the primary scent goals
- Select only the most relevant notes (typically 3-6 notes)
- Consider the psychological and olfactory impact of each note
- Focus on notes that create the desired emotional response or scent experience
- MAINTAIN CONSISTENT ORDER in your response

Respond with ONLY a valid JSON object with no additional text:
{
  "selected_notes": [
    {
      "note": "note name exactly as provided",
      "type": "top/middle/base",
      "reasoning": "brief explanation of how this note helps achieve the goal"
    }
  ]
}`;

  const userPrompt = `Fragrance: ${productTitle}

Primary Scent Goals: ${primaryGoals.join(", ")}
Scent Vibes: ${scentVibes.join(", ")}

All Available Notes:
${allNotes.map(({ note, type }) => `- ${note} (${type} note)`).join("\n")}

Analyze and select the notes that most effectively help achieve the primary scent goals: "${primaryGoals.join(
    " and "
  )}". Focus on notes that create the desired psychological impact and olfactory experience.`;

  try {
    const llmResponse = await callLLM(systemPrompt, userPrompt, {
      temperature: 0.3,
      maxTokens: 2000,
    });
    const analysis = parseLLMJsonResponse(llmResponse);

    // Add metadata
    const enrichedAnalysis = {
      ...analysis,
      goals: primaryGoals,
      total_available_notes: allNotes.length,
      generated_at: new Date().toISOString(),
    };

    // Cache the analysis
    goalsAnalysisCache.set(productTitle, enrichedAnalysis);

    console.log(
      `✅ Generated and cached goals analysis with ${analysis.selected_notes.length} notes`
    );
    return enrichedAnalysis;
  } catch (error) {
    console.error(`❌ Failed to analyze goals-specific notes:`, error.message);

    // Fallback analysis
    const fallbackAnalysis = {
      selected_notes: allNotes.slice(0, 3).map(({ note, type }) => ({
        note,
        type,
        reasoning: `${note} contributes to ${primaryGoals.join(" and ")}`,
      })),
      goals: primaryGoals,
      total_available_notes: allNotes.length,
      generated_at: new Date().toISOString(),
      fallback: true,
    };

    goalsAnalysisCache.set(productTitle, fallbackAnalysis);
    return fallbackAnalysis;
  }
}

/**
 * Generate goals-specific notes text (note names in order)
 */
export async function generateGoalsSpecificNotes(productTitle) {
  console.log(`🔄 Generating goals-specific notes for: ${productTitle}`);

  try {
    const analysis = await getGoalsAnalysis(productTitle);
    const noteNames = analysis.selected_notes.map((note) => note.note);

    console.log(
      `✅ Generated goals-specific notes (${
        noteNames.length
      }): ${noteNames.join(", ")}`
    );
    return {
      noteNames: noteNames,
      analysis: analysis,
    };
  } catch (error) {
    console.error(`❌ Failed to generate goals-specific notes:`, error.message);
    return {
      noteNames: [],
      analysis: null,
    };
  }
}

/**
 * Generate goals-specific notes descriptions
 */
export async function generateGoalsSpecificNotesDescription(productTitle) {
  console.log(`🔄 Generating goals-specific descriptions for: ${productTitle}`);

  try {
    // Use the SAME analysis as notes generation
    const analysis = await getGoalsAnalysis(productTitle);
    const selectedNotes = analysis.selected_notes;
    const primaryGoals = analysis.goals;

    const systemPrompt = `You are a poetic fragrance copywriter specializing in evocative, emotional descriptions of fragrance notes. 

Your task is to write compelling, emotional descriptions that connect specific fragrance notes to the desired scent goals and feelings.

Style guidelines:
- Write 1-2 sentences per note
- Use vivid, sensory language
- Connect the note's olfactory properties to emotional/psychological benefits
- Focus on how each note helps achieve the stated goals
- Use metaphorical and poetic language
- Make each description unique and memorable

Example style: "Sun-bright bergamot sparks positive feelings and resilient confidence."

Respond with ONLY valid JSON with no additional text:
{
  "descriptions": [
    "Description for note 1",
    "Description for note 2"
  ]
}`;

    const userPrompt = `Fragrance: ${productTitle}
Primary Goals: ${primaryGoals.join(" and ")}

Selected Goal-Specific Notes (IN ORDER):
${selectedNotes
  .map(
    ({ note, type, reasoning }, index) =>
      `${index + 1}. ${note} (${type} note): ${reasoning}`
  )
  .join("\n")}

Write evocative, emotional descriptions for each selected note IN THE EXACT SAME ORDER, explaining how it contributes to achieving the goals of "${primaryGoals.join(
      " and "
    )}". Each description should be 1-2 sentences and connect the note's scent properties to the desired emotional impact.`;

    const llmResponse = await callLLM(systemPrompt, userPrompt, {
      temperature: 0.7,
      maxTokens: 5000,
    });
    const result = parseLLMJsonResponse(llmResponse);

    // Ensure we have descriptions for all notes
    const descriptions = selectedNotes.map((noteData, index) => ({
      note: noteData.note,
      type: noteData.type,
      description:
        result.descriptions && result.descriptions[index]
          ? result.descriptions[index]
          : `${noteData.note} enhances the ${primaryGoals.join(
              " and "
            )} experience.`,
      order: index,
    }));

    // Create the formatted descriptions (clean, no additional formatting)
    const formattedDescriptions = descriptions.map((d) => d.description);

    console.log(
      `✅ Generated ${descriptions.length} note descriptions in correct order`
    );
    console.log(`📋 Order: ${descriptions.map((d) => d.note).join(" → ")}`);

    return {
      descriptions: formattedDescriptions,
      notesOrder: descriptions.map((d) => d.note),
      fullData: descriptions,
      combinedText: formattedDescriptions.join("\n"),
    };
  } catch (error) {
    console.error(`❌ Failed to generate note descriptions:`, error.message);

    // Fallback using the same analysis
    try {
      const analysis = await getGoalsAnalysis(productTitle);
      const fallbackDescriptions = analysis.selected_notes.map(
        ({ note }) =>
          `${note} enhances your ${analysis.goals.join(" and ")} experience.`
      );

      return {
        descriptions: fallbackDescriptions,
        notesOrder: analysis.selected_notes.map((n) => n.note),
        fullData: [],
        combinedText: fallbackDescriptions.join("\n"),
      };
    } catch {
      return {
        descriptions: [`Generated goals description for ${productTitle}.`],
        notesOrder: [],
        fullData: [],
        combinedText: `Generated goals description for ${productTitle}.`,
      };
    }
  }
}

/**
 * Generate goals-specific notes images with enhanced caching
 */
export async function generateGoalsSpecificNotesImages(productTitle) {
  console.log(
    `🔄 Generating goals-specific notes images with enhanced caching for: ${productTitle}`
  );

  try {
    // Use the SAME analysis as text generation
    const analysis = await getGoalsAnalysis(productTitle);
    const selectedNotes = analysis.selected_notes;

    const generatedImages = [];

    // Process notes in the exact order from analysis
    for (let i = 0; i < selectedNotes.length; i++) {
      const noteData = selectedNotes[i];
      const note = noteData.note;
      const imageName = note.replace(/\s+/g, "_");

      console.log(
        `🎯 [${i + 1}/${
          selectedNotes.length
        }] Processing goal-specific note: ${note}`
      );

      try {
        // Use enhanced cache resolution (NO prefix now)
        const resolution = await resolveImageComplete(imageName);

        // Determine correct URL to use
        const shopifyUrl = resolution.shopifyUrl || resolution.cloudinaryUrl;

        if (!shopifyUrl) {
          console.error(`❌ No URL found for note (goal-specific): ${note}`);
          continue;
        }

        // Extract correct extension
        let ext = "png"; // fallback
        try {
          const urlPath = shopifyUrl.split("?")[0];
          const urlExt = urlPath.split(".").pop().toLowerCase();
          if (["webp", "png", "jpg", "jpeg", "gif"].includes(urlExt)) {
            ext = urlExt;
          } else {
            console.warn(`⚠️ Unknown extension for ${note}, using 'png'`);
          }
        } catch (err) {
          console.warn(
            `⚠️ Could not parse extension for ${note}:`,
            err.message
          );
        }

        // FINAL correct filename — NO "Goals_" prefix anymore
        const filename = `${imageName}.${ext}`;

        // Build image object
        const imageObj = {
          note,
          imagePath: shopifyUrl,
          cached: !!resolution.shopifyId,
          shopifyId: resolution.shopifyId || null,
          order: i,
          reasoning: noteData.reasoning,
          resolution: resolution,
          filename: filename, // Correct filename
        };

        generatedImages.push(imageObj);

        // Log status
        if (resolution.shopifyId && resolution.cloudinaryUrl) {
          console.log(
            `🎯 Using fully cached note image: ${note} (both_cached)`
          );
        } else if (resolution.cloudinaryUrl && !resolution.needsGeneration) {
          console.log(`🎯 Using Cloudinary cached note image: ${note}`);
        } else if (resolution.needsGeneration) {
          console.log(`🎨 Needs generation for note image: ${note}`);
        }
      } catch (error) {
        console.error(
          `❌ Failed to process goal-specific note image ${note}:`,
          error.message
        );
      }
    }

    // Ensure correct order (should already be correct, but just in case)
    generatedImages.sort((a, b) => a.order - b.order);

    console.log(
      `✅ Generated ${generatedImages.length} goals-specific note images in correct order:`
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
  } catch (error) {
    console.error(
      `❌ Failed to generate goals-specific images:`,
      error.message
    );
    throw error;
  }
}

/**
 * Clear cache for a specific product (useful for testing)
 */
export function clearGoalsAnalysisCache(productTitle = null) {
  if (productTitle) {
    goalsAnalysisCache.delete(productTitle);
    console.log(`🗑️ Cleared goals analysis cache for: ${productTitle}`);
  } else {
    goalsAnalysisCache.clear();
    console.log(`🗑️ Cleared entire goals analysis cache`);
  }
}

/**
 * Debug function to check cache status
 */
export function debugGoalsAnalysisCache() {
  console.log(`📊 Goals Analysis Cache Status:`);
  console.log(`  - Products cached: ${goalsAnalysisCache.size}`);
  for (const [product, analysis] of goalsAnalysisCache.entries()) {
    console.log(
      `  - ${product}: ${analysis.selected_notes.length} notes, generated at ${analysis.generated_at}`
    );
  }
}

/**
 * Generate combination of notes description using LLM
 * @param {string} productTitle - Product title
 * @returns {Promise<string>} Overall fragrance combination description
 */
export async function generateCombinationOfNotes(productTitle) {
  console.log(`🔄 Generating combination description for: ${productTitle}`);

  const perfumeData = findPerfumeByTitle(productTitle);
  if (!perfumeData) {
    throw new Error(`No perfume data found for ${productTitle}`);
  }

  const topNotes = perfumeData.top_notes || [];
  const middleNotes = perfumeData.middle_notes || [];
  const bottomNotes = perfumeData.bottom_notes || [];
  // const scentVibes = perfumeData.scent_vibes || [];

  const systemPrompt = `You are a master perfumer and fragrance copyWriter.
  Your task is to write a short, enticing marketing sentence (1-2 lines) that describes how the fragrance notes combine to create an unforgettable scent experience. 

      - Focus on the interaction and mood of the notes.
      - Write in an evocative, confident tone suitable for a product page.
      - Do not list notes mechanically — convey *how they feel together*.
      - Keep it concise: ideally 15 to 25 words, no more than 30.
      - Example: "Spicy black pepper melts into decadent cocoa for a confident, come-closer aura.
      - Do not include any JSON formatting or additional text.`;

  const userPrompt = `Fragrance: ${productTitle}
  
  Top Notes: ${topNotes.join(", ")}
  Middle Notes: ${middleNotes.join(", ")}
  Base Notes: ${bottomNotes.join(", ")}`;

  // Describe how these notes work together as a complete fragrance experience. Focus on the harmony, transitions, and overall olfactory journey rather than individual note descriptions.`;

  try {
    const llmResponse = await callLLM(systemPrompt, userPrompt, {
      temperature: 0.8, // Higher creativity for descriptive text
      maxTokens: 5000,
    });

    // Clean up the response (remove quotes if LLM wrapped it)
    const combinationDescription = llmResponse
      .replace(/^["']|["']$/g, "") // Remove surrounding quotes
      .trim();

    console.log(
      `✅ Generated combination description (${combinationDescription.length} characters)`
    );

    return combinationDescription;
  } catch (error) {
    console.error(
      `❌ Failed to generate combination description:`,
      error.message
    );
    throw error;
  }
}
