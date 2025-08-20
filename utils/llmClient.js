// utils/llmClient.js
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY, // Add to .env
  baseURL: "https://api.x.ai/v1",
});

/**
 * Call LLM with system and user prompts
 * @param {string} systemPrompt - System instruction
 * @param {string} userPrompt - User query
 * @param {Object} options - Additional options
 * @returns {Promise<string>} LLM response
 */
export async function callLLM(systemPrompt, userPrompt, options = {}) {
  const {
    model = "grok-3-mini",
    temperature = 0.7,
    maxTokens = 5000,
  } = options;

  try {
    console.log(`🤖 Calling LLM for text generation...`);

    const completion = await client.chat.completions.create({
      model: model,
      temperature: temperature,
      max_tokens: maxTokens,
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
    });

    const response = completion.choices[0].message.content;

    if (!response || response.trim().length === 0) {
      throw new Error("LLM returned empty response");
    }

    console.log(`✅ LLM response received (${response.length} characters)`);
    // console.log("Response:", response);

    return response;
  } catch (error) {
    console.error(`❌ LLM call failed:`, error.message);
    throw error;
  }
}

/**
 * Parse JSON response from LLM with error handling
 * @param {string} llmResponse - Raw LLM response
 * @returns {Object} Parsed JSON object
 */
export function parseLLMJsonResponse(llmResponse) {
  try {
    // Remove any markdown code blocks or extra formatting
    const cleanedResponse = llmResponse
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    return JSON.parse(cleanedResponse);
  } catch (error) {
    console.error("❌ Failed to parse LLM JSON response:", error.message);
    console.error("Raw response:", llmResponse);
    throw new Error("LLM returned invalid JSON format");
  }
}
