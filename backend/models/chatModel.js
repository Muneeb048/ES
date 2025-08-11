import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true }, // 👈 Add this
    message: { type: String, required: true },
    response: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    products: [
      {
        _id: String,
        title: String,
        price: Number,
        description: String,
        image: String,
        url: String,
      },
    ],
  },
  { timestamps: true },
  { collection: "chat_history" }
);

const Chat = mongoose.model("Chat", chatSchema);
export default Chat;
