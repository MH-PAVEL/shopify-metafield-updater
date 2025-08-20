// testImageGeneration.js
import "dotenv/config";
import { testImageGeneration } from "./generators/imageCore.js";
import { testImageGenerator } from "./generators/imageGenerators.js";

async function runTests() {
  console.log("🚀 Starting image generation tests...\n");

  try {
    // Test core image generation
    console.log("1️⃣ Testing core image generation...");
    await testImageGeneration();

    console.log("\n" + "=".repeat(50) + "\n");

    // Test product-specific image generation
    console.log("2️⃣ Testing product image generation...");
    await testImageGenerator();

    console.log(
      "\n✅ All tests passed! Image generation is working correctly."
    );
  } catch (error) {
    console.error("\n❌ Test failed:", error.message);
    process.exit(1);
  }
}

runTests();
