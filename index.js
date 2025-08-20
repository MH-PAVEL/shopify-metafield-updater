// index.js - Main orchestrator for automated metafield processing
import "dotenv/config";
import { findMatchingProducts } from "./productMatcher.js";
import { processProductMetafields } from "./batchProcessor.js";
import {
  loadProcessedProducts,
  saveProcessedProduct,
} from "./utils/progressTracker.js";

// Configuration
const BATCH_SIZE = 1; // How many products to process per run
const FORCE_REPROCESS = false; // Set to true to reprocess already updated products

async function main() {
  console.log("🚀 Starting Automated Shopify Metafield Processor");
  console.log("=================================================");

  try {
    // Step 1: Find matching products between Shopify and local JSON
    console.log("\n📋 Step 1: Finding matching products...");
    const matchingProducts = await findMatchingProducts();

    if (matchingProducts.length === 0) {
      console.log(
        "❌ No matching products found between Shopify and local JSON"
      );
      return;
    }

    console.log(`✅ Found ${matchingProducts.length} matching products`);

    // Step 2: Load already processed products
    console.log("\n📊 Step 2: Checking processing history...");
    const processedProducts = await loadProcessedProducts();
    console.log(`📈 Previously processed: ${processedProducts.size} products`);

    // Step 3: Filter out already processed products (unless force reprocess)
    let productsToProcess = matchingProducts;

    if (!FORCE_REPROCESS) {
      productsToProcess = matchingProducts.filter(
        (product) => !processedProducts.has(product.id)
      );
      console.log(
        `🎯 Products needing processing: ${productsToProcess.length}`
      );
    } else {
      console.log(
        `🔄 Force reprocess enabled - processing all ${productsToProcess.length} products`
      );
    }

    if (productsToProcess.length === 0) {
      console.log("✅ All matching products have already been processed!");
      console.log("💡 Set FORCE_REPROCESS = true to reprocess all products");
      return;
    }

    // Step 4: Process products in batches
    console.log(
      `\n🔄 Step 3: Processing ${Math.min(
        BATCH_SIZE,
        productsToProcess.length
      )} products...`
    );
    const batch = productsToProcess.slice(0, BATCH_SIZE);

    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < batch.length; i++) {
      const product = batch[i];
      console.log(`\n[${i + 1}/${batch.length}] Processing: ${product.title}`);
      console.log(`ID: ${product.id}`);

      try {
        const result = await processProductMetafields(product);

        if (result.success) {
          // Save to processed list
          await saveProcessedProduct(product.id, product.title);
          successCount++;
          console.log(`✅ Successfully processed: ${product.title}`);
        } else {
          errorCount++;
          console.log(
            `❌ Failed to process: ${product.title} - ${result.error}`
          );
        }
      } catch (error) {
        errorCount++;
        console.log(`❌ Error processing ${product.title}:`, error.message);
      }

      // Add delay between products to avoid rate limits
      if (i < batch.length - 1) {
        console.log("⏳ Waiting 2 seconds before next product...");
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    // Step 5: Summary
    console.log("\n🎉 Batch Processing Complete!");
    console.log("============================");
    console.log(`✅ Successfully processed: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log(
      `📊 Total remaining: ${productsToProcess.length - batch.length}`
    );

    if (productsToProcess.length > BATCH_SIZE) {
      console.log(
        `\n💡 Run the script again to process the next ${Math.min(
          BATCH_SIZE,
          productsToProcess.length - BATCH_SIZE
        )} products`
      );
    } else {
      console.log("\n🎯 All matching products have been processed!");
    }
  } catch (error) {
    console.error("❌ Fatal error:", error.message);
    process.exit(1);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);
const command = args[0] || "process";

switch (command) {
  case "process":
  case "run":
    await main();
    break;

  case "status":
    console.log("📊 Processing Status");
    console.log("===================");
    const processed = await loadProcessedProducts();
    const matching = await findMatchingProducts();
    console.log(`📈 Processed: ${processed.size}`);
    console.log(`🎯 Total matching: ${matching.length}`);
    console.log(`⏳ Remaining: ${matching.length - processed.size}`);
    break;

  case "reset":
    console.log("🔄 Resetting processing history...");
    await saveProcessedProduct("RESET", "RESET"); // This will clear the file
    console.log("✅ Processing history cleared");
    break;

  default:
    console.log("\n📖 Available commands:");
    console.log("  process/run - Process products (default)");
    console.log("  status      - Show processing status");
    console.log("  reset       - Clear processing history");
    console.log("\nUsage: node index.js [command]");
    break;
}
