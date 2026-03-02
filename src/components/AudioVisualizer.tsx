import React from 'react';
import { motion } from 'motion/react';

interface AudioVisualizerProps {
  volume: number; // 0-255
  isActive: boolean;
  color?: string;
}

export function AudioVisualizer({ volume, isActive, color = "bg-cyber-green" }: AudioVisualizerProps) {
  // Create 10 bars for a more detailed retro look
  const bars = Array.from({ length: 12 }, (_, i) => i);

  return (
    <div className="flex items-end justify-center gap-[2px] h-12">
      {bars.map((i) => {
        // Calculate height based on volume and randomness to make it look alive
        // Quantize the height to make it look like blocks
        const rawHeight = isActive 
          ? Math.max(10, Math.min(100, (volume / 255) * 100 * (0.5 + Math.random()))) 
          : 5;
        
        // Snap to nearest 10%
        const height = Math.floor(rawHeight / 10) * 10;
        
        return (
          <motion.div
            key={i}
            className={`w-2 ${color} opacity-80`}
            animate={{ height: `${height}%` }}
            transition={{ type: "tween", ease: "linear", duration: 0.1 }} // Snappy transition
            style={{
              boxShadow: `0 0 5px ${color.replace('bg-', '')}` // Simple glow
            }}
          />
        );
      })}
    </div>
  );
}
