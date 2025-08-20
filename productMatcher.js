// productMatcher.js - Find products that exist in both Shopify and local JSON
import "dotenv/config";
import fetch from "node-fetch";
import fs from "fs/promises";

const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;

/**
 * Load local perfume data from JSON file
 */
async function loadLocalPerfumes() {
  try {
    const file = await fs.readFile("transformed_perfumes.json", "utf8");
    const localPerfumes = JSON.parse(file);

    // Create a map for quick lookup by title (case-insensitive)
    const titleMap = new Map();
    localPerfumes.forEach((perfume) => {
      const normalizedTitle = perfume.title.trim().toLowerCase();
      titleMap.set(normalizedTitle, perfume);
    });

    console.log(`📁 Loaded ${localPerfumes.length} perfumes from local JSON`);
    return titleMap;
  } catch (error) {
    throw new Error(
      `Failed to load transformed_perfumes.json: ${error.message}`
    );
  }
}

/**
 * Fetch all products from Shopify with their IDs and titles
 */
async function fetchAllShopifyProducts() {
  console.log("🔍 Fetching all products from Shopify...");

  let hasNextPage = true;
  let afterCursor = null;
  let allProducts = [];

  while (hasNextPage) {
    const query = `
      {
        products(first: 100${afterCursor ? `, after: "${afterCursor}"` : ""}) {
          edges {
            cursor
            node {
              id
              title
              handle
            }
          }
          pageInfo {
            hasNextPage
          }
        }
      }
    `;

    const response = await fetch(STORE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": ACCESS_TOKEN,
      },
      body: JSON.stringify({ query }),
    });

    if (!response.ok) {
      throw new Error(
        `Shopify API error: ${response.status} ${response.statusText}`
      );
    }

    const result = await response.json();

    if (result.errors) {
      throw new Error(`GraphQL errors: ${JSON.stringify(result.errors)}`);
    }

    if (!result.data?.products) {
      throw new Error("Invalid response from Shopify API");
    }

    const edges = result.data.products.edges;
    const products = edges.map((edge) => ({
      id: edge.node.id,
      title: edge.node.title,
      handle: edge.node.handle,
      normalizedTitle: edge.node.title.trim().toLowerCase(),
    }));

    allProducts.push(...products);

    hasNextPage = result.data.products.pageInfo.hasNextPage;
    afterCursor = hasNextPage ? edges[edges.length - 1].cursor : null;

    console.log(`📦 Fetched ${allProducts.length} products so far...`);
  }

  console.log(`✅ Total Shopify products: ${allProducts.length}`);
  return allProducts;
}

/**
 * Find products that exist in both Shopify and local JSON
 */
export async function findMatchingProducts() {
  try {
    // Load local perfume data
    const localPerfumeMap = await loadLocalPerfumes();

    // Fetch all Shopify products
    const shopifyProducts = await fetchAllShopifyProducts();

    // Find matches
    const matchingProducts = [];
    const matchedTitles = [];

    for (const shopifyProduct of shopifyProducts) {
      const localPerfume = localPerfumeMap.get(shopifyProduct.normalizedTitle);

      if (localPerfume) {
        matchingProducts.push({
          id: shopifyProduct.id,
          title: shopifyProduct.title,
          handle: shopifyProduct.handle,
          localData: localPerfume,
        });
        matchedTitles.push(shopifyProduct.title);
      }
    }

    // Display results
    console.log(`\n🎯 Matching Analysis:`);
    console.log(`   📦 Total Shopify products: ${shopifyProducts.length}`);
    console.log(`   📁 Total local perfumes: ${localPerfumeMap.size}`);
    console.log(`   ✅ Matching products: ${matchingProducts.length}`);

    if (matchingProducts.length > 0) {
      console.log(`\n📋 Matched Products:`);
      matchedTitles.forEach((title, index) => {
        console.log(`   ${index + 1}. ${title}`);
      });
    }

    // Show some unmatched examples for debugging
    const unmatchedShopify = shopifyProducts
      .filter((p) => !localPerfumeMap.has(p.normalizedTitle))
      .slice(0, 5);

    const unmatchedLocal = Array.from(localPerfumeMap.keys())
      .filter(
        (title) => !shopifyProducts.some((p) => p.normalizedTitle === title)
      )
      .slice(0, 5);

    if (unmatchedShopify.length > 0) {
      console.log(`\n❌ Sample unmatched Shopify products:`);
      unmatchedShopify.forEach((p) => console.log(`   - "${p.title}"`));
    }

    if (unmatchedLocal.length > 0) {
      console.log(`\n❌ Sample unmatched local perfumes:`);
      unmatchedLocal.forEach((title) => console.log(`   - "${title}"`));
    }

    return matchingProducts;
  } catch (error) {
    console.error("❌ Error finding matching products:", error.message);
    throw error;
  }
}
