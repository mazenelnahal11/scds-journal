"use client";

import { motion } from "framer-motion";
import { ReactNode } from "react";

/**
 * template.tsx is a special Next.js file that creates a new instance (remounts) 
 * on navigation, perfect for entering/exiting animations.
 */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 15 }}
      transition={{ 
        type: "spring", 
        stiffness: 260, 
        damping: 20, 
        opacity: { duration: 0.25 }
      }}
    >
      {children}
    </motion.div>
  );
}
