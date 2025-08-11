import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// 📦 Add this function
function linkifyMarkdown(text) {
  const urlRegex = /((https?:\/\/[^\s]+))/g;
  return text.replace(urlRegex, (url) => `[${url}](${url})`);
}

const ChatBubble = ({ msg }) => {
  const isUser = msg.role === "user";

  // ✅ Convert raw URLs to markdown links
  const parsedText = linkifyMarkdown(msg.text || "");

  return (
    <div
      className={`p-1 rounded-xl flex flex-col ${
        isUser
          ? "bg-blue-600 self-end ml-auto"
          : "bg-gray-700 self-start mr-auto"
      }`}
      style={{ maxWidth: "77%", width: "fit-content" }}
    >
      {/* Message text bubble */}
      <div
        className="inline-block px-3 py-1 rounded-md break-words text-white"
        style={{
          maxWidth: "100%",
          backgroundColor: "transparent",
          alignSelf: isUser ? "flex-end" : "flex-start",
        }}
      >
        <div className="prose prose-invert max-w-full">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ node, ...props }) => (
                <a
                  {...props}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 underline hover:text-blue-500"
                />
              ),
            }}
          >
            {parsedText}
          </ReactMarkdown>
        </div>
      </div>

      {/* Product cards (only for assistant messages) */}
      {msg.products?.length > 0 && (
        <div className="mt-3 space-y-2">
          {msg.products
            .filter((p) => p?.title && p?.price)
            .map((product, pidx) => (
              <div
                key={pidx}
                className="bg-gray-800 p-3 rounded-lg shadow border border-gray-700 hover:border-blue-400 transition"
              >
                {product.image && (
                  <img
                    src={product.image}
                    alt={product.title}
                    className="w-full h-32 object-cover rounded mb-2"
                  />
                )}

                <h4 className="font-semibold text-sm">
                  <Link
                    to={`/product/${product._id}`}
                    className="text-blue-400 underline hover:text-blue-500 transition"
                  >
                    {product.title}
                  </Link>
                </h4>

                <p className="text-xs text-gray-400 mb-1">
                  {product.description?.slice(0, 60)}...
                </p>

                <p className="text-blue-400 font-semibold text-sm">
                  ${product.price}
                </p>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

export default ChatBubble;
