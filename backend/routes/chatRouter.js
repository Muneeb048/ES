import express from "express";
import { Groq } from "groq-sdk";
import dotenv from "dotenv";
import { getVectorStore } from "../utils/vectorStore.js"; // Adjust path as necessary
import Chat from "../models/chatModel.js";

dotenv.config();

const chatRouter = express.Router();
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

chatRouter.post("/", async (req, res) => {
  const { message, userId } = req.body;

  if (!userId || !message) {
    return res.status(400).json({ error: "Missing userId or message" });
  }

  try {
    const emojiTriggers = {
      smile: "🙂",
      "thumbs up": "👍",
      sad: "😢",
      fire: "🔥",
      heart: "❤️",
      angry: "😠",
      party: "🥳",
      fuck: "🖕",
    };

    const trimmedMsg = message.trim().toLowerCase();
    let matchedEmoji = null;

    for (const key in emojiTriggers) {
      if (trimmedMsg.includes(key)) {
        matchedEmoji = emojiTriggers[key];
        break;
      }
    }

    if (matchedEmoji) {
      await Chat.create({ userId, message, response: matchedEmoji });
      return res.json({ response: matchedEmoji, products: [] });
    }

    // 1. Fetch chat history for context
    const previousMessages = await Chat.find({ userId })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    const memoryMessages = previousMessages.reverse().flatMap((msg) => [
      { role: "user", content: msg.message },
      { role: "assistant", content: msg.response },
    ]);

    // 2. Get retriever from vector store
    const retriever = await getVectorStore();
    if (!retriever || typeof retriever.getRelevantDocuments !== "function") {
      throw new Error("Invalid retriever from getVectorStore()");
    }

    // 3. Fetch relevant documents
    const results = await retriever.getRelevantDocuments(message, { k: 6 });
    console.log("📚 Retrieved relevant docs:", results);

    // 4. Create context text
    const contextText = results.length
      ? results
          .map((doc, i) => {
            const { _id, name, price, category, brand, stock } =
              doc.metadata || {};
            return (
              `Product ${i + 1}:\n` +
              `Name: [${name ?? "Unknown"}](/product/${_id})\n` +
              `Price: $${price ?? "N/A"}\n` +
              `Category: ${category ?? "N/A"}\n` +
              `Brand: ${brand ?? "N/A"}\n` +
              `In Stock: ${
                typeof stock === "number"
                  ? stock > 0
                    ? "Available"
                    : "Out of stock"
                  : "N/A"
              }`
            );
          })
          .join(`\n\n`)
      : "No results found.";

    // 5. Build messages for Groq
    const messages = [
      {
        role: "system",
        content:
          "You are an intelligent, helpful assistant like ChatGPT. Respond to user questions clearly, concisely, and politely. Use natural language, break down complex ideas, and provide examples when helpful. When referring to online resources, include clickable links in Markdown format like: [OpenAI](https://openai.com) or raw links: https://openai.com. Maintain a friendly tone. Answer queries related to the Website.",
      },
      ...memoryMessages,
      {
        role: "user",
        content: `Context:\n${contextText}\n\nQuestion: ${message}`,
      },
    ];

    // 6. Get response from Groq
    let reply;
    try {
      const response = await groq.chat.completions.create({
        messages,
        model: "llama3-70b-8192",
        temperature: 0.7,
        max_tokens: 1024,
      });

      reply = response.choices[0].message.content;
      console.log("🤖 AI response:", reply);
    } catch (error) {
      console.error("🚨 Groq error:", error);
      if (
        error?.status === 503 ||
        error?.error?.error?.type === "internal_server_error"
      ) {
        return res.status(503).json({
          error: "Groq is currently over capacity. Please try again shortly.",
        });
      }

      return res.status(500).json({
        error: "Unexpected error from Groq.",
        details: error?.message || error,
      });
    }

    // 7. Save chat history
    await Chat.create({ userId, message, response: reply });

    // Remove duplicates by _id (if present)
    const seen = new Set();
    const productMetadata = results
      .map((doc) => doc.metadata || {})
      .filter((meta) => {
        if (!meta._id || seen.has(meta._id)) return false;
        seen.add(meta._id);
        return true;
      });

    // 8. Send response
    res.json({
      response: reply,
      products: productMetadata,
    });
  } catch (err) {
    console.error("❌ Chat error:", err);
    res.status(500).json({ error: "Failed to process chat." });
  }
});

export default chatRouter;
