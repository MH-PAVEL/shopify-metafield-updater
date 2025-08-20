// utils/shopifyCollectionManager.js
import fetch from "node-fetch";
import { findPerfumeByTitle } from "./dataLoader.js";

const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;

// Collection mapping for gender targeting
const GENDER_COLLECTIONS = {
  Female: "gid://shopify/Collection/271932981353", // Women
  Male: "gid://shopify/Collection/276830224489", // Men
  Unisex: "gid://shopify/Collection/276913127529", // Unisex
};

/**
 * Get current collections for a product
 * @param {string} productId - Shopify product ID
 * @returns {Promise<Array>} Array of collection IDs
 */
async function getCurrentProductCollections(productId) {
  const query = `
    query GetProductCollections($productId: ID!) {
      product(id: $productId) {
        id
        title
        collections(first: 250) {
          edges {
            node {
              id
              title
            }
          }
        }
      }
    }
  `;

  const variables = { productId };

  try {
    const response = await fetch(STORE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": ACCESS_TOKEN,
      },
      body: JSON.stringify({ query, variables }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} - ${response.statusText}`);
    }

    const result = await response.json();

    if (!result.data?.product) {
      throw new Error("Product not found");
    }

    return result.data.product.collections.edges.map((edge) => ({
      id: edge.node.id,
      title: edge.node.title,
    }));
  } catch (error) {
    console.error(`❌ Failed to get current collections:`, error.message);
    throw error;
  }
}

/**
 * Add product to collections
 * @param {string} productId - Shopify product ID
 * @param {Array} collectionIds - Array of collection IDs to add to
 * @returns {Promise<Object>} Result of the operation
 */
async function addProductToCollections(productId, collectionIds) {
  const mutation = `
    mutation CollectionAddProducts($id: ID!, $productIds: [ID!]!) {
      collectionAddProducts(id: $id, productIds: $productIds) {
        collection {
          id
          title
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const results = [];

  for (const collectionId of collectionIds) {
    const variables = {
      id: collectionId,
      productIds: [productId],
    };

    try {
      const response = await fetch(STORE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": ACCESS_TOKEN,
        },
        body: JSON.stringify({ query: mutation, variables }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} - ${response.statusText}`);
      }

      const result = await response.json();

      if (!result.data?.collectionAddProducts) {
        throw new Error(`Invalid response: ${JSON.stringify(result)}`);
      }

      if (result.data.collectionAddProducts.userErrors.length > 0) {
        const errors = result.data.collectionAddProducts.userErrors;
        results.push({
          collectionId,
          success: false,
          error: errors[0].message,
        });
      } else {
        const collection = result.data.collectionAddProducts.collection;
        results.push({
          collectionId,
          collectionTitle: collection.title,
          success: true,
        });
      }
    } catch (error) {
      results.push({
        collectionId,
        success: false,
        error: error.message,
      });
    }
  }

  return results;
}

/**
 * Process target gender from local data and assign to appropriate collections
 * @param {string} productId - Shopify product ID
 * @param {string} productTitle - Product title
 * @returns {Promise<Object>} Processing result
 */
export async function processTargetGenderCollections(productId, productTitle) {
  console.log(`\n🎯 Processing target gender collections for: ${productTitle}`);

  try {
    // Get perfume data from local JSON file
    const perfumeData = findPerfumeByTitle(productTitle);

    if (!perfumeData) {
      return {
        success: false,
        message: "Perfume data not found in local database",
      };
    }

    if (
      !perfumeData.target_gender ||
      !Array.isArray(perfumeData.target_gender)
    ) {
      return {
        success: false,
        message: "No target_gender data found",
      };
    }

    const targetGenderArray = perfumeData.target_gender;
    console.log(`👥 Target Gender: ${JSON.stringify(targetGenderArray)}`);

    // Map gender values to collection IDs
    const collectionsToAdd = [];
    const unmappedGenders = [];

    for (const gender of targetGenderArray) {
      const collectionId = GENDER_COLLECTIONS[gender];
      if (collectionId) {
        collectionsToAdd.push({
          gender: gender,
          collectionId: collectionId,
        });
      } else {
        unmappedGenders.push(gender);
      }
    }

    if (collectionsToAdd.length === 0) {
      return {
        success: false,
        message: "No valid gender collections found",
        unmappedGenders,
      };
    }

    // Get current collections
    const currentCollections = await getCurrentProductCollections(productId);
    const currentCollectionIds = currentCollections.map((c) => c.id);

    // Filter out collections the product is already in
    const newCollections = collectionsToAdd.filter(
      ({ collectionId }) => !currentCollectionIds.includes(collectionId)
    );

    if (newCollections.length === 0) {
      console.log(`✅ Already in all target gender collections`);
      return {
        success: true,
        message: "Product already in all target collections",
        alreadyInCollections: collectionsToAdd.map((c) => c.gender),
      };
    }

    // Add to collections
    const collectionIds = newCollections.map((c) => c.collectionId);
    const addResults = await addProductToCollections(productId, collectionIds);

    // Summary
    const successful = addResults.filter((r) => r.success);
    const failed = addResults.filter((r) => !r.success);

    if (successful.length > 0) {
      console.log(`✅ Added to ${successful.length} collections:`);
      successful.forEach((result) => {
        const mapping = collectionsToAdd.find(
          (c) => c.collectionId === result.collectionId
        );
        console.log(`   - ${mapping?.gender}: ${result.collectionTitle}`);
      });
    }

    if (failed.length > 0) {
      console.log(`❌ Failed to add to ${failed.length} collections`);
    }

    return {
      success: successful.length > 0,
      addedToCollections: successful.length,
      failedCollections: failed.length,
      genderValues: targetGenderArray,
      collectionsAdded: successful.map((r) => {
        const mapping = collectionsToAdd.find(
          (c) => c.collectionId === r.collectionId
        );
        return {
          gender: mapping?.gender,
          collectionId: r.collectionId,
          collectionTitle: r.collectionTitle,
        };
      }),
      unmappedGenders,
      addResults,
    };
  } catch (error) {
    console.error(
      `❌ Failed to process target gender collections:`,
      error.message
    );
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Display available gender collection mappings
 */
export function displayGenderCollectionMappings() {
  console.log(`\n📋 Available Gender → Collection Mappings:`);
  Object.entries(GENDER_COLLECTIONS).forEach(([gender, collectionId]) => {
    console.log(`  ${gender}: ${collectionId}`);
  });
}
