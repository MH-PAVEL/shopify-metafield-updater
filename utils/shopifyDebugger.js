// utils/shopifyDebugger.js - Debug utility for Shopify operations
export function logShopifyRequest(operation, data) {
  console.log(`\n🔍 [DEBUG] ${operation.toUpperCase()} Request:`);
  console.log(`📤 Data:`, JSON.stringify(data, null, 2));
}

export function logShopifyResponse(operation, response) {
  console.log(`\n🔍 [DEBUG] ${operation.toUpperCase()} Response:`);
  console.log(`📥 Status: ${response.status}`);
  console.log(`📥 Data:`, JSON.stringify(response.data, null, 2));
}

export function logProcessingStep(step, details) {
  console.log(`\n🔄 [STEP ${step}] ${details}`);
}

export function logError(operation, error) {
  console.error(`\n❌ [ERROR] ${operation.toUpperCase()}:`);
  console.error(`Message: ${error.message}`);
  if (error.stack) {
    console.error(`Stack: ${error.stack}`);
  }
}
