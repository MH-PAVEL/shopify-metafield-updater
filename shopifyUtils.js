// shopifyUtils.js
import fetch from "node-fetch";

const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;

export async function updateProductMetafields(productId, fields) {
  const metafields = Object.entries(fields).map(([key, value]) => ({
    namespace: "custom",
    key,
    value,
    type: "single_line_text_field",
  }));

  const mutation = `
    mutation productUpdate($input: ProductInput!) {
      productUpdate(input: $input) {
        product { id title }
        userErrors { field message }
      }
    }
  `;

  const response = await fetch(STORE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": ACCESS_TOKEN,
    },
    body: JSON.stringify({
      query: mutation,
      variables: { input: { id: productId, metafields } },
    }),
  });

  const result = await response.json();

  if (result.data.productUpdate.userErrors.length > 0) {
    throw new Error(JSON.stringify(result.data.productUpdate.userErrors));
  }

  return result;
}
