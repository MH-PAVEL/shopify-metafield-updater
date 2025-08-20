import "dotenv/config";
import fetch from "node-fetch";
import fs from "fs/promises";

const STORE_URL = process.env.SHOPIFY_STORE_URL;
const ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;

// Load local perfume titles
const file = await fs.readFile("transformed_perfumes.json", "utf8");
const localPerfumes = JSON.parse(file);
const localTitles = new Set(
  localPerfumes.map((p) => p.title.trim().toLowerCase())
);

async function fetchAllProducts() {
  let hasNextPage = true;
  let afterCursor = null;
  let allShopifyTitles = [];

  while (hasNextPage) {
    const query = `
      {
        products(first: 100${afterCursor ? `, after: "${afterCursor}"` : ""}) {
          edges {
            cursor
            node {
              title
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

    const result = await response.json();

    if (!result.data) {
      console.error("❌ Error:", result.errors || result);
      return;
    }

    const edges = result.data.products.edges;
    const titles = edges.map((edge) => edge.node.title.trim().toLowerCase());
    allShopifyTitles.push(...titles);

    hasNextPage = result.data.products.pageInfo.hasNextPage;
    afterCursor = hasNextPage ? edges[edges.length - 1].cursor : null;
  }

  return allShopifyTitles;
}

const allShopifyTitles = await fetchAllProducts();
const matched = allShopifyTitles.filter((title) => localTitles.has(title));

console.log(`✅ Found ${matched.length} matching products:\n`);
matched.forEach((title) => console.log(`- ${title}`));
