export type Suit = 'H' | 'D' | 'C' | 'S'; // Hearts, Diamonds, Clubs, Spades

export interface Card {
  suit: Suit;
  value: number; // 2 to 14 (11=J, 12=Q, 13=K, 14=A)
  id: string; // unique card id (e.g. "H-14")
}

export enum HandRank {
  HighCard = 0,
  OnePair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  FourOfAKind = 7,
  StraightFlush = 8,
  RoyalFlush = 9,
}

export interface HandEvaluation {
  rank: HandRank;
  score: number; // For easy comparison (e.g., base score based on rank + tie-breaker parts)
  label: string; // Hand name in Japanese (e.g. "フルハウス")
  cards: Card[]; // The 5 cards that make up the best hand
  tieBreakers: number[]; // Array of card values for comparison if hands have the same rank
}

export type PlayerActionType = 'idle' | 'check' | 'call' | 'raise' | 'fold' | 'allin' | 'blind';

export interface Player {
  id: string;
  name: string;
  avatar: string; // Emoji avatar or character icon
  chips: number;
  currentBet: number;
  cards: Card[];
  isUser: boolean;
  isFolded: boolean;
  isAllIn: boolean;
  lastAction: PlayerActionType;
  lastActionAmount?: number;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  personality: 'conservative' | 'aggressive' | 'balanced' | 'bluffer'; // AI styles
  activeStamp?: string; // Active anime emote stamp name (e.g. "nico", "doya", "cry")
}

export type RoundPhase = 'waiting' | 'preflop' | 'flop' | 'turn' | 'river' | 'showdown' | 'ended';

export interface GameState {
  players: Player[];
  communityCards: Card[];
  deck: Card[];
  pot: number;
  currentBet: number; // Highest bet in the current round
  dealerIndex: number;
  currentPlayerIndex: number;
  lastActionPlayerIndex: number; // To check when the betting round is complete
  roundPhase: RoundPhase;
  smallBlind: number;
  bigBlind: number;
  minRaise: number;
  gameLog: string[];
  winners: Array<{
    playerId: string;
    handEval?: HandEvaluation;
    amountWon: number;
  }>;
  handCount: number;
  discardPile: Card[];
  firstBidderIndex: number | null;
}

export interface GameStats {
  handsPlayed: number;
  handsWon: number;
  biggestPotWon: number;
  bestHandReached: string;
  totalProfit: number;
}
