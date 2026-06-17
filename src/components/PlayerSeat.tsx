import { Player, RoundPhase, HandEvaluation, Card } from '../types';
import CardView from './CardView';
import { Coins, User, Bot, Award, Smile } from 'lucide-react';
import { evaluate5CardHand, evaluateBest5Of7 } from '../utils/pokerEvaluator';

interface PlayerSeatProps {
  player: Player;
  isCurrent: boolean;
  roundPhase: RoundPhase;
  communityCards: any[];
  showCpuCards: boolean; // Option to show CPU cards for debugging or showdown
  isWinner: boolean;
  wonAmount?: number;
  onCardClick?: (cardIndex: number) => void;
  selectedCardIndices?: number[];
}

// Emote stamp helpers (Professional cyber style)
const getStampEmoji = (stamp: string) => {
  switch (stamp) {
    case 'nico': return '😎';
    case 'pun': return '⚡';
    case 'cry': return '🙄';
    case 'doya': return '👑';
    case 'allin': return '🔥';
    case 'pray': return '🍀';
    case 'gahn': return '😮';
    default: return '💬';
  }
};

const getStampText = (stamp: string) => {
  switch (stamp) {
    case 'nico': return 'Good Game';
    case 'pun': return 'No Chance';
    case 'cry': return 'Bad Beat';
    case 'doya': return 'Confident';
    case 'allin': return 'ALL IN!';
    case 'pray': return 'Good Luck';
    case 'gahn': return 'Nice Hand';
    default: return 'Message';
  }
};

export default function PlayerSeat({
  player,
  isCurrent,
  roundPhase,
  communityCards,
  showCpuCards,
  isWinner,
  wonAmount,
  onCardClick,
  selectedCardIndices,
}: PlayerSeatProps) {
  const getActionLabel = (action: string, amount?: number) => {
    switch (action) {
      case 'check': return 'チェック';
      case 'call': return 'コール';
      case 'raise': return `レイズ 🪙${amount}`;
      case 'fold': return 'フォールド';
      case 'allin': return 'ALL-IN!';
      case 'blind': return `アンティ 🪙${amount}`;
      default: return '';
    }
  };

  const getActionBgColor = (action: string) => {
    switch (action) {
      case 'fold': return 'bg-slate-900 border-slate-700 text-slate-400';
      case 'raise': return 'bg-amber-950 border-amber-500 text-amber-400';
      case 'allin': return 'bg-rose-950 border-rose-500 text-rose-350 animate-bounce';
      case 'call': return 'bg-emerald-950 border-emerald-500 text-emerald-400';
      case 'check': return 'bg-sky-950 border-sky-500 text-sky-400';
      default: return 'bg-indigo-950 border-indigo-500 text-indigo-400';
    }
  };

  // Evaluate current hand for display if player is active (combining 2 hole cards + community cards)
  let handLabel = '';
  let bestCardsIds: string[] = [];
  const combinedCards = [...player.cards, ...(communityCards || [])];
  if (!player.isFolded && combinedCards.length >= 5) {
    const best = evaluateBest5Of7(combinedCards);
    if (best && best.rank !== undefined) {
      handLabel = best.label;
      bestCardsIds = best.cards.map(c => c.id);
    }
  }

  const hasAction = player.lastAction !== 'idle';
  const showCards = player.isUser || showCpuCards || (roundPhase === 'showdown' && !player.isFolded);

  return (
    <div 
      className={`relative flex flex-col items-center p-2.5 md:p-3.5 transition-all duration-300 rounded-[28px] ${
        isCurrent 
          ? 'bg-gradient-to-b from-slate-900 to-slate-950 border-3 border-amber-500 ring-2 ring-amber-400/40 shadow-[0_0_20px_rgba(245,158,11,0.3)] scale-102 z-20' 
          : 'bg-slate-900 border border-slate-800 shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
      } ${player.isFolded ? 'opacity-30 scale-95' : 'opacity-100'} max-w-[155px] md:max-w-[185px]`}
      id={`player-seat-${player.id}`}
    >
      {/* CUT-OUT EMOTION STAMP POPUP BUBBLE */}
      {player.activeStamp && (
        <div className="absolute -top-16 left-1/2 -translate-x-1/2 z-40 animate-bounce pointer-events-none">
          <div className="bg-slate-950 text-white rounded-xl p-1.5 shadow-2xl border border-slate-700 flex flex-col items-center gap-0.5 min-w-[90px] scale-110">
            <span className="text-xl drop-shadow-sm">{getStampEmoji(player.activeStamp)}</span>
            <span className="text-[9px] text-amber-400 font-bold tracking-wider px-1.5 py-0.5 bg-slate-900 rounded-md border border-slate-800 whitespace-nowrap leading-none">
              {getStampText(player.activeStamp)}
            </span>
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-slate-950 border-r border-b border-slate-700 rotate-45" />
          </div>
        </div>
      )}

      {/* Dealer/Blinds Chip Markers */}
      <div className="absolute -top-3.5 flex gap-1 z-15">
        {player.isDealer && (
          <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-amber-400 border-2 border-white text-[10px] font-black text-slate-950 shadow shadow-amber-400/50" title="Dealer">
            D
          </span>
        )}
        {player.isSmallBlind && (
          <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-indigo-500 border-2 border-white text-[10px] font-black text-white shadow shadow-indigo-500/50" title="Small Blind">
            SB
          </span>
        )}
        {player.isBigBlind && (
          <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-rose-600 border-2 border-white text-[10px] font-black text-white shadow shadow-rose-600/50" title="Big Blind">
            BB
          </span>
        )}
      </div>

      {/* Winner Overlay Banner */}
      {isWinner && wonAmount && wonAmount > 0 && (
        <div className="absolute -top-9 animate-bounce flex flex-col items-center justify-center z-30">
          <div className="bg-gradient-to-r from-yellow-450 via-amber-400 to-yellow-450 text-slate-950 font-black px-3.5 py-1 rounded-full shadow-[0_4px_12px_rgba(251,191,36,0.5)] border border-amber-300 flex items-center gap-1.5 text-xs">
            <Award className="h-3.5 w-3.5 stroke-[2.5] text-amber-950 fill-amber-300 animate-spin" />
            <span>WIN 🪙{wonAmount}</span>
          </div>
        </div>
      )}

      {/* Active turn pulse ring */}
      {isCurrent && (
        <span className="absolute inset-0 rounded-[28px] border border-amber-500 animate-ping opacity-20 pointer-events-none" />
      )}

      {/* Action bubble display */}
      {hasAction && (
        <div className={`absolute -bottom-4 px-3 py-1 text-[10px] md:text-2xs font-extrabold rounded-full border shadow-lg z-25 ${getActionBgColor(player.lastAction)}`}>
          {getActionLabel(player.lastAction, player.lastActionAmount)}
        </div>
      )}

      {/* Hand description overlay */}
      {!player.isFolded && handLabel && (
        <div className="absolute -top-3.5 right-0.5 bg-gradient-to-r from-indigo-600 to-sky-500 text-white text-[9px] font-black px-2 py-0.5 rounded-lg z-15 border border-indigo-400 shadow-[0_4px_10px_rgba(99,102,241,0.3)] whitespace-nowrap animate-pulse">
          ⚡ {handLabel}
        </div>
      )}

      {/* Cards Layout - Hole Cards for Texas Hold'em */}
      <div className={`flex mb-2 relative items-center justify-center ${player.isUser ? 'h-24 sm:h-28 md:h-32' : 'h-14 sm:h-16 md:h-18'}`}>
        {player.cards.length === 0 ? (
          <div className="w-16 flex items-center justify-center h-12 border border-dashed border-slate-700 bg-slate-800/40 rounded-xl text-[9px] font-mono text-slate-500 animate-pulse">
            WAITING
          </div>
        ) : (
          player.cards.map((card, i) => {
            return (
              <div
                key={card.id}
                className={`transition-all duration-300 shrink-0 relative ${
                  player.isUser
                    ? 'mx-1 cursor-pointer hover:-translate-y-1.5'
                    : 'mx-0.5'
                }`}
              >
                <CardView
                  card={card}
                  faceUp={showCards}
                  isHighlighted={isWinner && bestCardsIds.includes(card.id)}
                  animateDelay={i * 0.15}
                  className={`transition-all duration-300 ${
                    player.isUser
                      ? 'scale-90 sm:scale-100'
                      : 'scale-55 sm:scale-60 md:scale-65'
                  }`}
                />
              </div>
            );
          })
        )}
      </div>

      {/* Avatar and Info Row */}
      <div className={`flex gap-2 items-center w-full px-2 py-1.5 rounded-2xl shadow-sm overflow-hidden border ${
        player.isUser 
          ? 'bg-slate-850 border-amber-500/30' 
          : 'bg-slate-950/80 border-slate-800'
      }`}>
        {/* Avatar badge */}
        <div className={`relative flex items-center justify-center h-8 w-8 md:h-9.5 md:w-9.5 rounded-full text-base md:text-xl shadow-sm border ${
          player.isUser 
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-500' 
            : 'bg-slate-800 border-slate-700 text-indigo-400'
        } shrink-0`}>
          {player.avatar}
          <div className="absolute -bottom-1 -right-1 bg-slate-900 border border-slate-700 p-0.5 rounded-full">
            {player.isUser ? (
              <User className="h-2 w-2 text-amber-500" />
            ) : (
              <Bot className="h-2 w-2 text-indigo-400" />
            )}
          </div>
        </div>

        {/* Name and Stack */}
        <div className="flex flex-col select-none overflow-hidden text-left leading-tight">
          <span className={`text-[10px] md:text-2xs font-extrabold truncate w-14 sm:w-18 md:w-20 ${
            player.isUser ? 'text-amber-500' : 'text-slate-300'
          }`}>
            {player.name}
          </span>
          <span className="text-[10px] md:text-2xs font-sans font-black text-amber-450 flex items-center gap-0.5">
            <Coins className="h-3 w-3 text-amber-500 fill-amber-500/20 shrink-0" />
            🪙{player.chips}
          </span>
        </div>
      </div>

      {/* Current Bet Overlay */}
      {player.currentBet > 0 && (
        <div className="absolute -bottom-6.5 bg-slate-950 border border-amber-550 px-2.5 py-0.5 rounded-full flex items-center gap-0.5 shadow-md text-[9px] md:text-[10px] font-sans font-black text-amber-400">
          <div className="h-2 w-2 rounded-full bg-amber-500 animate-pulse mr-0.5" />
          Bet: 🪙{player.currentBet}
        </div>
      )}
    </div>
  );
}
