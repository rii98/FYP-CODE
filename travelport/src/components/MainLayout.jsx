import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Navbar from "./Navbar";
import PremiumFooter from "./ui/PremiumFooter";
import PhonePromptModal from "./auth/PhonePromptModal";
import { authAPI } from "../utils/api";

export default function MainLayout() {
  const location = useLocation();
  const [showPhonePrompt, setShowPhonePrompt] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setShowPhonePrompt(false);
      return;
    }

    const checkPhone = async () => {
      try {
        const stored = JSON.parse(localStorage.getItem("user") || "null");
        if (stored?.phone) {
          setShowPhonePrompt(false);
          return;
        }

        const response = await authAPI.getCurrentUser();
        if (response.success) {
          localStorage.setItem("user", JSON.stringify(response.data));
          setShowPhonePrompt(Boolean(response.data?.needsPhone));
        }
      } catch (_error) {
        setShowPhonePrompt(false);
      }
    };

    checkPhone();
  }, [location.pathname]);

  const handlePhoneSaved = (user) => {
    if (user) {
      localStorage.setItem("user", JSON.stringify(user));
    }
    setShowPhonePrompt(false);
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8fbff_0%,#eef4ff_28%,#ffffff_100%)]">
      <PhonePromptModal open={showPhonePrompt} onComplete={handlePhoneSaved} />
      <Navbar />
      <AnimatePresence mode="wait">
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <Outlet />
        </motion.main>
      </AnimatePresence>
      <PremiumFooter />
    </div>
  );
}
