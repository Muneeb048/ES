import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import ChatBubble from "../ChatBubble";
import Lottie from "lottie-react";
import typingAnimation from "../../assets/lottie/Typing Indicator.json";
import chatLottie from "../../assets/lottie/ChatBot.json";

const getUserId = () => {
  let userId = localStorage.getItem("chat_user_id");
  if (!userId) {
    userId = crypto.randomUUID();
    localStorage.setItem("chat_user_id", userId);
  }
  return userId;
};

const languages = [
  { code: "en-US", label: "English (US)" },
  { code: "ur-PK", label: "Urdu" },
  { code: "es-ES", label: "Spanish" },
  { code: "fr-FR", label: "French" },
  { code: "de-DE", label: "German" },
  { code: "zh-CN", label: "Chinese" },
  { code: "ja-JP", label: "Japanese" },
  { code: "hi-IN", label: "Hindi" },
  { code: "ar-SA", label: "Arabic" },
  { code: "ru-RU", label: "Russian" },
  { code: "ko-KR", label: "Korean" },
  { code: "tr-TR", label: "Turkish" },

  // Add more languages if you want
];

const ChatbotPopup = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [userInput, setUserInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [listening, setListening] = useState(false);
  const [language, setLanguage] = useState("en-US");
  const [speechError, setSpeechError] = useState(null);

  const chatEndRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (
      !("SpeechRecognition" in window) &&
      !("webkitSpeechRecognition" in window)
    ) {
      console.warn("Speech Recognition API not supported in this browser.");
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.lang = language;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
      setSpeechError(null);
    };
    recognition.onend = () => setListening(false);

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setSpeechError(event.error);
      setListening(false);
    };

    recognition.onresult = (event) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript) {
        setUserInput(finalTranscript);
      } else {
        setUserInput(interimTranscript);
      }
    };

    recognitionRef.current = recognition;

    // Cleanup on unmount
    return () => {
      recognition.stop();
      setListening(false);
    };
  }, [language]); // Re-run when language changes to update recognition.lang

  useEffect(() => {
    const welcomeMessage = {
      sender: "assistant",
      text: "Hi there! 👋 How can I help you today?",
      timestamp: new Date().toISOString(),
    };
    setMessages([welcomeMessage]);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
        inputRef.current?.focus();
      }, 300);
    } else if (messages.length > 0) {
      setUnreadCount((prev) => prev + 1);
    }
  }, [isOpen, messages, loading]);

  const sendMessage = async (inputText = null) => {
    const text = inputText !== null ? inputText : userInput;
    if (!text.trim()) return;

    const userMsg = { role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setUserInput("");
    setLoading(true);

    try {
      const res = await axios.post("http://localhost:5000/api/chat", {
        message: text,
        userId: getUserId(),
      });

      const { response, products } = res.data;

      const botMsg = {
        role: "assistant",
        text: response,
        products: products || [],
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Error getting response." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") sendMessage();
  };

  const handleMicClick = () => {
    if (!recognitionRef.current) return;
    if (listening) {
      recognitionRef.current.stop();
    } else {
      setSpeechError(null);
      recognitionRef.current.start();
    }
  };

  const handleLanguageChange = (e) => {
    setLanguage(e.target.value);
    if (recognitionRef.current && listening) {
      recognitionRef.current.stop(); // Stop current recognition
      // on next useEffect, recognition will restart with new language
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={() => {
            setIsOpen(true);
            setUnreadCount(0);
          }}
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 bg-white p-3 rounded-full shadow-lg hover:scale-105 transition-transform duration-300 z-50"
          aria-label="Open chat"
        >
          <Lottie
            animationData={chatLottie}
            loop
            autoplay
            className="w-10 h-10"
          />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs px-1.5 py-0.5 rounded-full">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      <div
        className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 transition-all duration-500 transform ${
          isOpen
            ? "translate-y-0 opacity-100 scale-100"
            : "translate-y-10 opacity-0 scale-95 pointer-events-none"
        }`}
      >
        <div
          className={`w-[380px] h-[400px] sm:h-[520px] rounded-2xl shadow-2xl flex flex-col border backdrop-blur-md transition-colors duration-500 ${
            darkMode
              ? "bg-white/10 border-white/20 text-white"
              : "bg-white border-gray-300 text-black"
          }`}
        >
          {/* Header */}
          <div className="p-3 sm:p-4 border-b flex justify-between items-center">
            <span className="font-semibold text-base sm:text-lg">
              🤖 AI Chat
            </span>
            <div className="flex items-center gap-2 sm:gap-3">
              <select
                value={language}
                onChange={handleLanguageChange}
                className={`bg-gray-700 border rounded px-2 py-1 text-xs sm:text-sm ${
                  darkMode
                    ? "border-white/50 text-white"
                    : "border-gray-400 text-white"
                }`}
                aria-label="Select language"
              >
                {languages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setDarkMode((prev) => !prev)}
                className={`text-xs px-2 py-1 rounded ${
                  darkMode
                    ? "bg-gray-600 text-white hover:bg-gray-500"
                    : "bg-gray-200 text-black hover:bg-gray-300"
                } transition`}
                aria-label="Toggle light/dark mode"
              >
                {darkMode ? "Light" : "Dark"}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="text-sm hover:text-red-400 transition"
                aria-label="Close chat"
              >
                ✖
              </button>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-2 sm:p-3 space-y-2 custom-scrollbar max-h-[280px] sm:max-h-[400px]">
            {messages.map((msg, idx) => (
              <div key={idx} className="animate-fadeIn">
                <ChatBubble msg={msg} />
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 ml-2 animate-fadeIn">
                <div className="w-8 h-8 sm:w-10 sm:h-10">
                  <Lottie animationData={typingAnimation} loop autoplay />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Speech recognition error message + retry */}
          {speechError && (
            <div className="text-red-500 text-xs px-4 py-1 bg-red-100 rounded m-2 flex justify-between items-center">
              <span>Speech recognition error: {speechError}</span>
              <button
                onClick={() => {
                  setSpeechError(null);
                  if (recognitionRef.current) recognitionRef.current.start();
                }}
                className="underline ml-2 text-red-700"
                aria-label="Retry speech recognition"
              >
                Retry
              </button>
            </div>
          )}

          {/* Input + Mic + Send Buttons */}
          <div className="relative flex items-center border-t p-2 sm:p-3">
            <input
              ref={inputRef}
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className={`w-full pr-24 pl-4 py-2 sm:py-3 rounded-full outline-none placeholder-gray-400 ${
                darkMode ? "bg-white/10 text-white" : "bg-gray-100 text-black"
              } text-sm sm:text-base`}
              aria-label="Chat input"
            />

            {/* Mic Button */}
            <button
              onClick={handleMicClick}
              title={listening ? "Stop listening" : "Start speaking"}
              className={`absolute right-16 z-10 flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full transition-all duration-300 focus:outline-none ${
                listening
                  ? "bg-red-600 text-white shadow-[0_0_10px_2px_rgba(220,38,38,0.7)] animate-pulse"
                  : "bg-indigo-600 text-white hover:bg-indigo-700 active:scale-90"
              }`}
              type="button"
              aria-pressed={listening}
            >
              {/* Mic SVG */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5 sm:w-6 sm:h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 1v11m0 0a3 3 0 003-3V4a3 3 0 00-6 0v5a3 3 0 003 3zm0 0v6m-4-6a4 4 0 008 0m-4 6v3m-4 0h8"
                />
              </svg>
            </button>

            {/* Send Button */}
            <button
              onClick={() => sendMessage()}
              className="absolute right-5 z-10 flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-indigo-600 hover:bg-indigo-700 active:scale-90 transition duration-200 text-white"
              title="Send message"
              type="button"
              aria-label="Send message"
            >
              {/* Send SVG Icon */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5 sm:w-6 sm:h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 19L19 5M19 5h-6M19 5v6"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default ChatbotPopup;
