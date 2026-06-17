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

// Emote stamp helpers
const getStampEmoji = (stamp: string) => {
  switch (stamp) {
    case 'nico': return '🌸(✿＞◡＜)✿';
    case 'pun': return '💢( ｰ̀εｰ́ )💢';
    case 'cry': return '🥺( >﹏< )💦';
    case 'doya': return '😏(⌐■_■)✧';
    case 'allin': return '🔥(✧ω✧)🔥';
    case 'pray': return '✨( ᵕ人ᵕ )✨';
    case 'gahn': return '😱( ﾟдﾟ)💧';
    default: return '💬';
  }
};

const getStampText = (stamp: string) => {
  switch (stamp) {
    case 'nico': return 'にこにこ🌸';
    case 'pun': return 'ぷんぷん！💢';
    case 'cry': return 'はわわ🥺';
    case 'doya': return 'ドヤァ✨';
    case 'allin': return '全賭！！🔥';
    case 'pray': return 'お祈り✨';
    case 'gahn': return 'がーん😱';
    default: return 'おしゃべり';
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
      case 'check': return 'パス（チェック）';
      case 'call': return 'コール';
      case 'raise': return `レイズ（ビッド）🪙${amount}`;
      case 'fold': return 'ドロップ';
      case 'allin': return 'オールイン！';
      case 'blind': return `アンティ 🪙${amount}`;
      default: return '';
    }
  };

  const getActionBgColor = (action: string) => {
    switch (action) {
      case 'fold': return 'bg-rose-100 border-rose-400 text-rose-600';
      case 'raise': return 'bg-amber-100 border-amber-400 text-amber-700';
      case 'allin': return 'bg-pink-500 border-white text-white animate-bounce';
      case 'call': return 'bg-emerald-100 border-emerald-400 text-emerald-700';
      case 'check': return 'bg-sky-100 border-sky-450 text-sky-700';
      default: return 'bg-indigo-100 border-indigo-400 text-indigo-700';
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
          ? 'bg-pink-50 border-4 border-pink-400 ring-4 ring-pink-300/60 shadow-[0_8px_20px_rgba(244,63,94,0.35)] scale-102 z-20' 
          : 'bg-white border-2 border-pink-100 shadow-[0_5px_15px_-4px_rgba(244,63,94,0.1)]'
      } ${player.isFolded ? 'opacity-35 scale-95' : 'opacity-100'} max-w-[155px] md:max-w-[185px]`}
      id={`player-seat-${player.id}`}
    >
      {/* CUT-OUT EMOTION STAMP POPUP BUBBLE (雀魂風スタンプ) */}
      {player.activeStamp && (
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 z-40 animate-bounce pointer-events-none">
          <div className="bg-gradient-to-b from-white to-pink-50 text-slate-900 rounded-2xl p-2 shadow-[0_10px_20px_rgba(244,63,94,0.3)] border-2 border-pink-400 font-extrabold flex flex-col items-center gap-0.5 min-w-[100px] scale-110">
            <span className="text-xl md:text-2xl drop-shadow-xs">{getStampEmoji(player.activeStamp)}</span>
            <span className="text-[10px] text-pink-600 font-bold tracking-wider bg-pink-100/80 px-2 py-0.5 rounded-full border border-pink-200 whitespace-nowrap leading-none">
              {getStampText(player.activeStamp)}
            </span>
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-pink-50 border-r-2 border-b-2 border-pink-400 rotate-45" />
          </div>
        </div>
      )}

      {/* Dealer/Blinds Chip Markers */}
      <div className="absolute -top-3.5 flex gap-1 z-15">
        {player.isDealer && (
          <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-amber-400 border-2 border-white text-[10px] font-black text-slate-950 shadow shadow-amber-400/50" title="Dealer">
            親D
          </span>
        )}
        {player.isSmallBlind && (
          <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-pink-500 border-2 border-white text-[10px] font-black text-white shadow shadow-pink-500/50" title="Small Blind">
            小
          </span>
        )}
        {player.isBigBlind && (
          <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-indigo-600 border-2 border-white text-[10px] font-black text-white shadow shadow-indigo-600/50" title="大">
            大
          </span>
        )}
      </div>

      {/* Winner Overlay Banner */}
      {isWinner && wonAmount && wonAmount > 0 && (
        <div className="absolute -top-9 animate-bounce flex flex-col items-center justify-center z-30">
          <div className="bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-300 text-slate-950 font-black px-3.5 py-1 rounded-full shadow-[0_4px_12px_rgba(251,191,36,0.5)] border-2 border-white flex items-center gap-1.5 text-xs">
            <Award className="h-3.5 w-3.5 stroke-[2.5] text-amber-950 fill-amber-300 animate-spin" />
            <span>勝利 🪙{wonAmount}</span>
          </div>
        </div>
      )}

      {/* Active turn pulse ring */}
      {isCurrent && (
        <span className="absolute inset-0 rounded-[24px] border-2 border-pink-400 animate-ping opacity-45 pointer-events-none" />
      )}

      {/* Action bubble display */}
      {hasAction && (
        <div className={`absolute -bottom-4 px-3 py-1 text-[10px] md:text-xs font-black rounded-full border-2 shadow-lg z-25 ${getActionBgColor(player.lastAction)}`}>
          {getActionLabel(player.lastAction, player.lastActionAmount)}
        </div>
      )}

      {/* Hand description overlay */}
      {!player.isFolded && handLabel && (
        <div className="absolute -top-3.5 right-0.5 bg-gradient-to-r from-[#FF5E97] to-[#FF8DA7] text-white text-[9px] md:text-[10px] font-black px-2 py-0.5 rounded-full z-15 border-2 border-white shadow-[0_4px_10px_rgba(255,94,151,0.3)] whitespace-nowrap animate-pulse">
          ✨ {handLabel}
        </div>
      )}

      {/* Cards Layout - Hole Cards for Texas Hold'em */}
      <div className={`flex mb-2 relative items-center justify-center ${player.isUser ? 'h-24 sm:h-28 md:h-32' : 'h-14 sm:h-16 md:h-18'}`}>
        {player.cards.length === 0 ? (
          <div className="w-16 flex items-center justify-center h-12 border-2 border-dashed border-pink-300 bg-pink-50/40 rounded-2xl text-[9px] font-sans font-bold text-pink-400 animate-pulse">
            待機中🎀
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

      {/* Avatar and Info Row (Cute Style) */}
      <div className={`flex gap-2 items-center w-full px-2 py-1.5 rounded-2xl shadow-xs overflow-hidden border ${
        player.isUser 
          ? 'bg-pink-50/70 border-pink-200/90' 
          : 'bg-slate-50/80 border-slate-200/90'
      }`}>
        {/* Avatar badge */}
        <div className={`relative flex items-center justify-center h-8 w-8 md:h-9.5 md:w-9.5 rounded-full text-base md:text-xl shadow-sm border ${
          player.isUser 
            ? 'bg-pink-100 border-pink-300 text-pink-600' 
            : 'bg-indigo-50 border-indigo-200 text-indigo-500'
        } shrink-0`}>
          {player.avatar}
          <div className="absolute -bottom-1 -right-1 bg-white border border-slate-250 p-0.5 rounded-full">
            {player.isUser ? (
              <User className="h-2 w-2 text-pink-500" />
            ) : (
              <Bot className="h-2 w-2 text-indigo-500" />
            )}
          </div>
        </div>

        {/* Name and Stack */}
        <div className="flex flex-col select-none overflow-hidden text-left leading-tight">
          <span className={`text-[10px] md:text-xs font-black truncate w-14 sm:w-18 md:w-20 ${
            player.isUser ? 'text-pink-600' : 'text-slate-700'
          }`}>
            {player.name}
          </span>
          <span className="text-[10px] md:text-xs font-sans font-black text-amber-500 flex items-center gap-0.5">
            <Coins className="h-3 w-3 text-amber-500 fill-amber-500/20 shrink-0" />
            🪙{player.chips}
          </span>
        </div>
      </div>

      {/* Current Bet Overlay */}
      {player.currentBet > 0 && (
        <div className="absolute -top-5.5 bg-white border-2 border-pink-400 px-2.5 py-0.5 rounded-full flex items-center gap-0.5 shadow-md text-[9px] md:text-[10px] font-sans font-black text-pink-600">
          <div className="h-2 w-2 rounded-full bg-pink-500 animate-pulse mr-0.5" />
          ベット: 🪙{player.currentBet}
        </div>
      )}
    </div>
  );
}
