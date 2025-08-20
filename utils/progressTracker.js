// utils/progressTracker.js - Track which products have been processed
import fs from "fs/promises";
import path from "path";

const PROCESSED_PRODUCTS_FILE = "processed_products.json";

/**
 * Load the list of already processed products
 */
export async function loadProcessedProducts() {
  try {
    const data = await fs.readFile(PROCESSED_PRODUCTS_FILE, "utf8");
    const processedList = JSON.parse(data);

    // Convert array to Set for fast lookup
    const processedSet = new Set();
    processedList.forEach((item) => {
      processedSet.add(item.id);
    });

    return processedSet;
  } catch (error) {
    if (error.code === "ENOENT") {
      // File doesn't exist yet, return empty set
      return new Set();
    }
    throw new Error(`Failed to load processed products: ${error.message}`);
  }
}

/**
 * Save a product as processed
 */
export async function saveProcessedProduct(productId, productTitle) {
  try {
    // Handle reset command
    if (productId === "RESET") {
      await fs.writeFile(PROCESSED_PRODUCTS_FILE, JSON.stringify([], null, 2));
      console.log("🗑️ Processed products history cleared");
      return;
    }

    // Load existing processed products
    let processedList = [];
    try {
      const data = await fs.readFile(PROCESSED_PRODUCTS_FILE, "utf8");
      processedList = JSON.parse(data);
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.warn(
          "⚠️ Error reading processed products file:",
          error.message
        );
      }
      // If file doesn't exist or is corrupt, start with empty array
      processedList = [];
    }

    // Check if product is already in the list
    const existingIndex = processedList.findIndex(
      (item) => item.id === productId
    );

    const newEntry = {
      id: productId,
      title: productTitle,
      processedAt: new Date().toISOString(),
      timestamp: Date.now(),
    };

    if (existingIndex !== -1) {
      // Update existing entry
      processedList[existingIndex] = newEntry;
    } else {
      // Add new entry
      processedList.push(newEntry);
    }

    // Sort by timestamp (most recent first)
    processedList.sort((a, b) => b.timestamp - a.timestamp);

    // Save to file
    await fs.writeFile(
      PROCESSED_PRODUCTS_FILE,
      JSON.stringify(processedList, null, 2)
    );

    console.log(`💾 Saved processing record for: ${productTitle}`);
  } catch (error) {
    console.error("❌ Failed to save processed product:", error.message);
    throw error;
  }
}

/**
 * Get processing statistics
 */
export async function getProcessingStats() {
  try {
    const data = await fs.readFile(PROCESSED_PRODUCTS_FILE, "utf8");
    const processedList = JSON.parse(data);

    const stats = {
      totalProcessed: processedList.length,
      lastProcessed: processedList.length > 0 ? processedList[0] : null,
      processedToday: 0,
      processedThisWeek: 0,
    };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

    processedList.forEach((item) => {
      const processedDate = new Date(item.processedAt);

      if (processedDate >= today) {
        stats.processedToday++;
      }

      if (processedDate >= weekAgo) {
        stats.processedThisWeek++;
      }
    });

    return stats;
  } catch (error) {
    if (error.code === "ENOENT") {
      return {
        totalProcessed: 0,
        lastProcessed: null,
        processedToday: 0,
        processedThisWeek: 0,
      };
    }
    throw error;
  }
}

/**
 * Display processing statistics
 */
export async function displayProcessingStats() {
  try {
    const stats = await getProcessingStats();

    console.log("\n📊 Processing Statistics");
    console.log("=======================");
    console.log(`📈 Total processed: ${stats.totalProcessed}`);
    console.log(`📅 Processed today: ${stats.processedToday}`);
    console.log(`📆 Processed this week: ${stats.processedThisWeek}`);

    if (stats.lastProcessed) {
      const lastDate = new Date(stats.lastProcessed.processedAt);
      console.log(`🕐 Last processed: ${lastDate.toLocaleString()}`);
      console.log(`📝 Last product: ${stats.lastProcessed.title}`);
    } else {
      console.log(`🕐 No products processed yet`);
    }

    return stats;
  } catch (error) {
    console.error("❌ Error displaying stats:", error.message);
    return null;
  }
}

/**
 * Remove a product from processed list (for reprocessing)
 */
export async function removeProcessedProduct(productId) {
  try {
    const data = await fs.readFile(PROCESSED_PRODUCTS_FILE, "utf8");
    let processedList = JSON.parse(data);

    const initialLength = processedList.length;
    processedList = processedList.filter((item) => item.id !== productId);

    if (processedList.length < initialLength) {
      await fs.writeFile(
        PROCESSED_PRODUCTS_FILE,
        JSON.stringify(processedList, null, 2)
      );
      console.log(`🗑️ Removed product from processed list: ${productId}`);
      return true;
    } else {
      console.log(`⚠️ Product not found in processed list: ${productId}`);
      return false;
    }
  } catch (error) {
    if (error.code === "ENOENT") {
      console.log(`⚠️ No processed products file exists`);
      return false;
    }
    throw error;
  }
}

/**
 * Get list of processed products (for debugging)
 */
export async function getProcessedProductsList() {
  try {
    const data = await fs.readFile(PROCESSED_PRODUCTS_FILE, "utf8");
    const processedList = JSON.parse(data);
    return processedList;
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}
