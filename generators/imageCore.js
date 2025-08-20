// generators/imageCore.js
import fs from "node:fs";
import path from "node:path";
import axios from "axios";
import FormData from "form-data";

const STABILITY_API_KEY = process.env.STABILITY_API_KEY;
const DEFAULT_SYSTEM_PROMPT =
  "Create a high-quality, professional product lifestyle image with clean composition, soft lighting, and minimal background. Focus on elegance and sophistication.";

/**
 * Generate image using Stability AI
 * @param {string} prompt - The image generation prompt
 * @param {string} filename - Output filename (without extension)
 * @param {Object} options - Additional options
 * @returns {Promise<string>} - Path to generated image
 */
export async function generateImage(
  prompt,
  filename = "generated_image",
  options = {}
) {
  if (!STABILITY_API_KEY) {
    throw new Error("STABILITY_API_KEY not found in environment variables");
  }

  const {
    width = 512,
    height = 512,
    outputFormat = "webp",
    systemPrompt = DEFAULT_SYSTEM_PROMPT,
    outputDir = "./generated_images",
  } = options;

  // Combine system prompt with user prompt
  const fullPrompt = `${systemPrompt} ${prompt}`;

  console.log(`🖼️  Generating image: ${filename}`);
  console.log(`📝 Prompt: ${fullPrompt.substring(0, 100)}...`);

  const payload = {
    prompt: fullPrompt,
    output_format: outputFormat,
    aspect_ratio: "1:1", // For 512x512 square images
  };

  try {
    const response = await axios.postForm(
      `https://api.stability.ai/v2beta/stable-image/generate/ultra`,
      axios.toFormData(payload, new FormData()),
      {
        validateStatus: undefined,
        responseType: "arraybuffer",
        headers: {
          Authorization: `Bearer ${STABILITY_API_KEY}`,
          Accept: "image/*",
        },
        timeout: 60000, // 60 second timeout
      }
    );

    if (response.status === 200) {
      // Ensure output directory exists
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // Create full file path
      const fullFilename = `${filename}.${outputFormat}`;
      const filePath = path.join(outputDir, fullFilename);

      // Write image file
      fs.writeFileSync(filePath, Buffer.from(response.data));

      console.log(`✅ Image saved: ${filePath}`);
      return filePath;
    } else {
      const errorMessage = response.data
        ? response.data.toString()
        : "Unknown error";
      throw new Error(
        `Stability AI API error ${response.status}: ${errorMessage}`
      );
    }
  } catch (error) {
    if (error.code === "ECONNABORTED") {
      throw new Error("Image generation timeout - please try again");
    }
    console.error(`❌ Image generation failed:`, error.message);
    throw error;
  }
}

/**
 * Test function to verify image generation works
 */
export async function testImageGeneration() {
  console.log("🧪 Testing image generation...");

  try {
    const testPrompt =
      "A luxury perfume bottle on a marble surface with soft golden lighting";
    const imagePath = await generateImage(testPrompt, "test_perfume_image");

    console.log("✅ Test successful!");
    console.log(`📍 Generated test image at: ${imagePath}`);

    // Check file exists and has content
    const stats = fs.statSync(imagePath);
    console.log(`📊 File size: ${(stats.size / 1024).toFixed(2)} KB`);

    return imagePath;
  } catch (error) {
    console.error("❌ Test failed:", error.message);
    throw error;
  }
}
