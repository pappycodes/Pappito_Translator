import React from 'react';
import { motion } from 'motion/react';

interface RoboticHeadProps {
  isTalking: boolean;
  className?: string;
}

export const RoboticHead: React.FC<RoboticHeadProps> = ({ isTalking, className = "" }) => {
  return (
    <div className={`relative ${className}`}>
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_0_10px_rgba(0,255,0,0.5)]"
      >
        {/* Head Outline - Retro Computer Shape */}
        <path
          d="M20 10 H80 V80 H20 V10 Z"
          stroke="currentColor"
          strokeWidth="2"
          className="text-cyber-green"
          fill="rgba(0, 20, 0, 0.5)"
        />
        {/* Antenna */}
        <path d="M50 10 V0" stroke="currentColor" strokeWidth="2" />
        <circle cx="50" cy="0" r="3" fill="currentColor" className={isTalking ? "animate-pulse" : ""} />

        {/* Ears/Bolts */}
        <rect x="10" y="30" width="10" height="20" stroke="currentColor" strokeWidth="2" />
        <rect x="80" y="30" width="10" height="20" stroke="currentColor" strokeWidth="2" />

        {/* Eyes - Pixelated */}
        <rect x="30" y="30" width="15" height="10" fill="currentColor" className="text-cyber-green" />
        <rect x="55" y="30" width="15" height="10" fill="currentColor" className="text-cyber-green" />
        
        {/* Glitch Eye Effect when talking */}
        {isTalking && (
          <motion.rect
            x="30" y="30" width="15" height="10"
            fill="var(--color-cyber-magenta)"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0, 1, 0] }}
            transition={{ duration: 0.2, repeat: Infinity, repeatDelay: 2 }}
          />
        )}

        {/* Mouth Area */}
        <rect x="30" y="55" width="40" height="15" stroke="currentColor" strokeWidth="1" fill="black" />

        {/* Animated Mouth Lines */}
        {isTalking ? (
          <motion.g
            initial={{ scaleY: 0.5 }}
            animate={{ scaleY: [0.2, 1, 0.4, 0.8, 0.2] }}
            transition={{ duration: 0.4, repeat: Infinity }}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          >
            <rect x="35" y="60" width="30" height="5" fill="currentColor" />
          </motion.g>
        ) : (
          <rect x="35" y="61" width="30" height="3" fill="currentColor" />
        )}

        {/* Scanlines on face */}
        <path d="M20 20 H80 M20 25 H80 M20 30 H80" stroke="currentColor" strokeWidth="0.5" opacity="0.3" />
      </svg>
      
      {/* Glitch Overlay Elements */}
      {isTalking && (
        <>
          <div className="absolute top-0 left-0 w-full h-full bg-cyber-green/10 animate-pulse mix-blend-overlay" />
          <div className="absolute -left-2 top-10 w-full h-2 bg-cyber-magenta/50 blur-sm animate-ping" style={{ animationDuration: '0.5s' }} />
        </>
      )}
    </div>
  );
};
