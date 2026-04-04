"use client";

import { motion } from "framer-motion";
import { BookOpen } from "lucide-react";

export default function Loading() {
  return (
    <div className="w-full min-h-[60vh] bg-surface flex flex-col items-center justify-center pt-20 pb-20">
      <motion.div 
        className="flex flex-col items-center gap-6"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
      >
        <motion.div
          animate={{ 
            scale: [1, 1.05, 1],
            opacity: [0.7, 1, 0.7] 
          }}
          transition={{ 
            duration: 2, 
            repeat: Infinity,
            ease: "easeInOut" 
          }}
          className="bg-primary/5 p-6 rounded-full relative"
        >
          {/* Subtle spinning background glow */}
          <motion.div 
            className="absolute inset-0 rounded-full border-2 border-secondary/20 border-t-secondary/60"
            animate={{ rotate: 360 }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          />
          <BookOpen className="w-12 h-12 text-secondary relative z-10" />
        </motion.div>
        
        <div className="flex flex-col items-center gap-3">
          <h2 className="font-serif text-lg md:text-xl font-bold text-primary tracking-wide">
            SCDS Journal
          </h2>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-secondary"
                animate={{ y: ["0%", "-50%", "0%"] }}
                transition={{
                  duration: 0.6,
                  repeat: Infinity,
                  delay: i * 0.15,
                  ease: "easeInOut"
                }}
              />
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
