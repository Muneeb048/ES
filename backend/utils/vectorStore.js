import dotenv from "dotenv";
dotenv.config();

import { CohereEmbeddings } from "@langchain/cohere";
import { Document } from "langchain/document";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { PineconeStore } from "@langchain/community/vectorstores/pinecone";
import { Pinecone } from "@pinecone-database/pinecone";

import connectDB from "../config/db.js";
import Product from "../models/productModel.js";

const PINECONE_API_KEY = process.env.PINECONE_API_KEY;
const PINECONE_INDEX_NAME = process.env.PINECONE_INDEX_NAME;

let retriever;

export async function getVectorStore() {
  if (retriever) return retriever;

  console.log("🧠 Connecting to MongoDB...");
  await connectDB();

  console.log("📦 Fetching products with populated category...");
  const products = await Product.find({}).populate("category").lean();

  if (!products.length) throw new Error("❌ No products found in DB");

  console.log("🔍 Sample product with category:", products[0]);

  console.log("📝 Formatting products as LangChain Documents...");

  const rawDocs = products
    .map((product) => {
      const name = (product.title || product.name || "").trim();
      if (!name) return null;

      const category =
        typeof product.category === "object" && product.category?.name
          ? product.category.name.trim()
          : "Uncategorized";

      const brand =
        typeof product.brand === "string"
          ? product.brand.trim()
          : product.brand?.name?.trim() || "No Brand";

      const stock =
        typeof product.countInStock === "number" && product.countInStock > 0
          ? product.countInStock
          : 0;

      const content = `
Product Name: ${name}
Category: ${category}
Brand: ${brand}
Price: $${product.price}
In Stock: ${stock}
`;

      return new Document({
        pageContent: content,
        metadata: {
          _id: String(product._id),
          name,
          category,
          brand,
          price: Number(product.price || 0),
          stock,
        },
        id: String(product._id), // 👈 set top-level id manually
      });
    })
    .filter(Boolean); // remove null entries

  console.log("✂️ Splitting documents...");
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });

  const splitDocs = await splitter.splitDocuments(rawDocs);

  console.log("🔢 Generating Cohere embeddings...");
  const embeddings = new CohereEmbeddings({
    apiKey: process.env.COHERE_API_KEY,
    model: "embed-english-v3.0",
  });

  console.log("🌲 Initializing Pinecone...");
  const pinecone = new Pinecone({ apiKey: PINECONE_API_KEY });
  const index = pinecone.index(PINECONE_INDEX_NAME);

  // ⚠️ OPTIONAL: clear old data before adding new (only for dev)
  if (process.env.CLEAR_PINECONE === "true") {
    console.log("🧹 Clearing previous Pinecone index data...");
    await index._deleteAll(); // WARNING: This deletes all vectors!
  }

  console.log("📥 Creating Pinecone vector store...");
  const vectorStore = await PineconeStore.fromDocuments(splitDocs, embeddings, {
    pineconeIndex: index,
  });

  console.log("✅ Vector store ready and retriever cached.");
  retriever = vectorStore.asRetriever();
  return retriever;
}

// Standalone run option: `RUN_VECTOR=true CLEAR_PINECONE=true node getVectorStore.js`
if (process.env.RUN_VECTOR === "true") {
  getVectorStore()
    .then(() => console.log("🎉 Pinecone vector store initialized."))
    .catch(console.error);
}
getVectorStore();
