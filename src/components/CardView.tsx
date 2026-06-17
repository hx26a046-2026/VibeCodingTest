import { motion } from 'motion/react';
import { Card } from '../types';
import { getSuitSymbol, getSuitColorClass, getCardValueLabel } from '../utils/pokerEvaluator';

interface CardViewProps {
  card?: Card; // If undefined, render back of the card
  faceUp?: boolean;
  className?: string;
  isHighlighted?: boolean; // Highlight cards in winning hand
  animateDelay?: number;
  key?: any;
}

export default function CardView({
  card,
  faceUp = true,
  className = '',
  isHighlighted = false,
  animateDelay = 0,
}: CardViewProps) {
  const isBack = !card || !faceUp;

  // Animation variants
  const cardVariants = {
    hidden: { scale: 0, opacity: 0, y: -50, rotate: -15 },
    visible: { 
      scale: 1, 
      opacity: 1, 
      y: 0, 
      rotate: 0,
      transition: { 
        type: 'spring', 
        stiffness: 260, 
        damping: 20, 
        delay: animateDelay 
      }
    }
  };

  return (
    <motion.div
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      whileHover={{ y: -6, scale: 1.05, transition: { duration: 0.15 } }}
      className={`relative w-16 h-24 sm:w-20 sm:h-28 md:w-24 md:h-34 rounded-2xl shadow-[0_5px_15px_-3px_rgba(255,94,151,0.25)] hover:shadow-[0_8px_20px_-3px_rgba(255,94,151,0.4)] cursor-pointer select-none origin-center shrink-0 border-[2.5px] border-white ${className}`}
      id={`card-${card ? card.id : 'back'}`}
    >
      {isBack ? (
        // Card Back Beautiful Pop Design
        <div className="absolute inset-0 w-full h-full bg-gradient-to-tr from-[#FF5E97] via-[#FF7EA5] to-[#FFD57A] rounded-[13px] flex items-center justify-center overflow-hidden">
          {/* Playful checkered or starburst overlay style */}
          <div className="absolute inset-1 border-[1.5px] border-dashed border-white/60 rounded-[10px] flex items-center justify-center overflow-hidden bg-white/5">
            {/* Cute background rotating flower/sun rays */}
            <div className="absolute w-28 h-28 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.25)_10%,transparent_60%)] rounded-full animate-pulse" />
            <div className="w-24 h-40 border-4 border-dotted border-white/15 rounded-full rotate-45 animate-[spin_40s_linear_infinite]" />
            {/* Cute star in middle */}
            <div className="absolute w-9 h-9 rounded-full flex items-center justify-center bg-white/35 backdrop-blur-xs shadow-inner">
              <span className="text-[18px] drop-shadow-[0_1.5px_0_rgba(0,0,0,0.1)] select-none animate-[bounce_1s_infinite_alternate]">⭐</span>
            </div>
          </div>
        </div>
      ) : (
        // Card Front Beautiful Pop Design
        <div 
          className={`absolute inset-0 w-full h-full bg-white rounded-[13px] flex flex-col justify-between p-2 shadow-sm transition-all duration-300 ${
            isHighlighted 
              ? 'border-4 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.8)] bg-amber-50/50' 
              : 'border border-pink-100'
          }`}
        >
          {/* Top-left corner identifier */}
          <div className="flex flex-col items-start leading-none">
            <span className={`text-[15px] sm:text-[18px] font-black font-sans ${getSuitColorClass(card.suit)}`}>
              {getCardValueLabel(card.value)}
            </span>
            <span className={`text-xs sm:text-sm -mt-0.5 ${getSuitColorClass(card.suit)}`}>
              {getSuitSymbol(card.suit)}
            </span>
          </div>

          {/* Large Center Symbol */}
          <div className="flex justify-center items-center h-full -mt-2">
            <span className={`text-2.5xl sm:text-3.5xl md:text-4xl ${getSuitColorClass(card.suit)} select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.06)]`}>
              {getSuitSymbol(card.suit)}
            </span>
          </div>

          {/* Bottom-right corner identifier (flipped) */}
          <div className="flex flex-col items-end leading-none rotate-180">
            <span className={`text-[15px] sm:text-[18px] font-black font-sans ${getSuitColorClass(card.suit)}`}>
              {getCardValueLabel(card.value)}
            </span>
            <span className={`text-xs sm:text-sm -mt-0.5 ${getSuitColorClass(card.suit)}`}>
              {getSuitSymbol(card.suit)}
            </span>
          </div>
        </div>
      )}
    </motion.div>
  );
}
