// utils/shopifyMetafieldUpdater.js
import fetch from "node-fetch";

const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;

// Use only the types that exist in Shopify schema - must match pre-defined metafield definitions
export const METAFIELD_TYPE_MAPPING = {
  // Text fields - use the types that already exist in your Shopify schema
  combination_of_notes: "list.single_line_text_field",
  goals_specific_notes_description: "list.single_line_text_field",

  season: "list.file_reference", // Keep as file_reference as per original schema
  occasion: "list.file_reference", // Keep as file_reference as per original schema

  // Image fields
  scent_lifestyle_image: "file_reference",
  top_vnotes: "list.file_reference",
  middle_vnotes: "list.file_reference",
  bottom_vnotes: "list.file_reference",
  goals_specific_notes: "list.file_reference",
};

/**
 * Update product metafields in Shopify
 * @param {string} productId - Shopify product ID
 * @param {Object} metafieldData - Organized metafield data
 * @returns {Promise<Object>} Update result
 */
export async function updateProductMetafields(productId, metafieldData) {
  console.log(`\n🔄 Updating metafields for product: ${productId}`);
  console.log(`📋 Fields to update: ${Object.keys(metafieldData).join(", ")}`);

  const mutation = `
    mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields {
          namespace
          key
          value
          type
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const metafields = [];

  for (const [key, data] of Object.entries(metafieldData)) {
    console.log(`📝 Preparing metafield: ${key}`);
    // console.log(`metafieldData for ${key}:`, data);

    // 1️⃣ Map the correct type from your METAFIELD_TYPE_MAPPING
    const correctType = METAFIELD_TYPE_MAPPING[key];
    if (!correctType) {
      console.warn(`⚠️ Unknown metafield type for key: ${key}, skipping...`);
      continue;
    }

    // 2️⃣ Prepare metafield object
    const metafield = {
      namespace: "custom",
      key: key,
      ownerId: productId,
      type: correctType,
      value: null, // will assign below
    };

    // 3️⃣ Handle value formatting based on type
    if (correctType === "list.single_line_text_field") {
      // For list.single_line_text_field → pass array as-is (Shopify expects JSON string)
      metafield.value = JSON.stringify(data.value);
      console.log(
        `📄 list.single_line_text_field → JSON.stringify(array), length: ${data.value.length}`
      );
    } else if (correctType === "list.file_reference") {
      // For list.file_reference → pass array of GIDs as JSON string
      metafield.value = JSON.stringify(data.value);
      console.log(
        `🖼️ list.file_reference → JSON.stringify(array), count: ${data.value.length}`
      );
    } else if (correctType === "file_reference") {
      // For file_reference → pass GID directly (string)
      metafield.value = data.value;
      console.log(`🖼️ file_reference → string: ${data.value}`);
    } else {
      console.warn(`⚠️ Unhandled metafield type: ${correctType}, skipping...`);
      continue;
    }

    // 4️⃣ Push metafield to array
    metafields.push(metafield);
  }

  const variables = { metafields };

  try {
    console.log(`🚀 Sending metafields update to Shopify...`);
    console.log(`📤 Metafields payload:`, JSON.stringify(variables, null, 2));

    const response = await fetch(STORE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": ACCESS_TOKEN,
      },
      body: JSON.stringify({
        query: mutation,
        variables: variables,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} - ${response.statusText}`);
    }

    const result = await response.json();

    if (!result.data || !result.data.metafieldsSet) {
      console.error(`❌ Invalid metafield response structure:`, result);
      throw new Error(`Invalid GraphQL response: ${JSON.stringify(result)}`);
    }

    if (result.data.metafieldsSet.userErrors.length > 0) {
      console.error(
        `❌ Metafield update errors:`,
        result.data.metafieldsSet.userErrors
      );
      throw new Error(
        `Metafield update failed: ${result.data.metafieldsSet.userErrors[0].message}`
      );
    }

    const updatedFields = result.data.metafieldsSet.metafields;
    console.log(`✅ Successfully updated ${updatedFields.length} metafields`);

    updatedFields.forEach((field) => {
      console.log(`  ✅ ${field.key} (${field.type}): Updated successfully`);
    });

    return {
      success: true,
      updatedFields: updatedFields.length,
      fields: updatedFields.map((f) => f.key),
    };
  } catch (error) {
    console.error(`❌ Failed to update metafields:`, error.message);
    throw error;
  }
}
