import mongoose from "mongoose";
import slugify from "slugify";
import dotenv from "dotenv";
import Product from "../models/productModel.js";
import Category from "../models/categoryModel.js";

dotenv.config();

const populateSlugs = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Connected to MongoDB");

    // --------- Update Categories ---------
    const categories = await Category.find({ slug: { $exists: false } });

    for (const category of categories) {
      category.slug = slugify(category.name, { lower: true, strict: true });
      await category.save();
      console.log(`✅ Category updated: ${category.name} -> ${category.slug}`);
    }

    // --------- Update Products ---------
    const products = await Product.find({ slug: { $exists: false } });

    for (const product of products) {
      product.slug = slugify(product.title, { lower: true, strict: true });
      await product.save();
      console.log(`✅ Product updated: ${product.title} -> ${product.slug}`);
    }

    console.log("🎉 Slug population complete.");
    process.exit();
  } catch (error) {
    console.error("❌ Error populating slugs:", error);
    process.exit(1);
  }
};

populateSlugs();
