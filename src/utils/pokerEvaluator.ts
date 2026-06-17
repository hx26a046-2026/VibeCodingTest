import { Card, Suit, HandRank, HandEvaluation } from '../types';

// Standard 52-card deck generator
export function generateDeck(): Card[] {
  const suits: Suit[] = ['H', 'D', 'C', 'S'];
  const deck: Card[] = [];
  
  for (const suit of suits) {
    for (let value = 2; value <= 14; value++) {
      deck.push({
        suit,
        value,
        id: `${suit}-${value}`,
      });
    }
  }
  
  return shuffle(deck);
}

// Fisher-Yates Shuffle
export function shuffle(deck: Card[]): Card[] {
  const newDeck = [...deck];
  for (let i = newDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
  }
  return newDeck;
}

// Translate hand rank to Japanese labels
export function getHandLabel(rank: HandRank): string {
  switch (rank) {
    case HandRank.RoyalFlush: return 'ロイヤルフラッシュ';
    case HandRank.StraightFlush: return 'ストレートフラッシュ';
    case HandRank.FourOfAKind: return 'フォー・オブ・ア・カインド';
    case HandRank.FullHouse: return 'フルハウス';
    case HandRank.Flush: return 'フラッシュ';
    case HandRank.Straight: return 'ストレート';
    case HandRank.ThreeOfAKind: return 'スリー・オブ・ア・カインド';
    case HandRank.TwoPair: return 'ツーペア';
    case HandRank.OnePair: return 'ワンペア';
    case HandRank.HighCard: return 'ハイカード';
    default: return '不明な役';
  }
}

// Evaluate exactly 5 cards
export function evaluate5CardHand(cards: Card[]): HandEvaluation {
  if (cards.length !== 5) {
    throw new Error('Must evaluate exactly 5 cards');
  }

  // Sort cards descending
  const sortedCards = [...cards].sort((a, b) => b.value - a.value);
  const values = sortedCards.map(c => c.value);
  const suits = sortedCards.map(c => c.suit);

  const isFlush = suits.every(s => s === suits[0]);

  // Check for straight
  let isStraight = false;
  let straightHighestValue = 0;

  // Check standard consecutive values
  const isNormalStraight = values[0] - values[4] === 4 && new Set(values).size === 5;
  // Check Ace-low straight (A, 5, 4, 3, 2)
  const isAceLowStraight = values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2;

  if (isNormalStraight) {
    isStraight = true;
    straightHighestValue = values[0];
  } else if (isAceLowStraight) {
    isStraight = true;
    straightHighestValue = 5; // Aces is low (5) index
  }

  // Calculate value counts to group pairs/trips/quads
  const valueCounts: { [key: number]: number } = {};
  for (const val of values) {
    valueCounts[val] = (valueCounts[val] || 0) + 1;
  }

  // Group by counts, then by value descending
  const groups = Object.entries(valueCounts).map(([val, count]) => ({
    value: Number(val),
    count,
  })).sort((a, b) => {
    if (a.count !== b.count) {
      return b.count - a.count; // high count first
    }
    return b.value - a.value;   // high value first
  });

  const groupCounts = groups.map(g => g.count);
  const groupValues = groups.map(g => g.value);

  let rank: HandRank = HandRank.HighCard;
  let tieBreakers: number[] = [];

  if (isFlush && isStraight) {
    if (straightHighestValue === 14) {
      rank = HandRank.RoyalFlush;
    } else {
      rank = HandRank.StraightFlush;
    }
    tieBreakers = [straightHighestValue];
  } else if (groupCounts[0] === 4) {
    rank = HandRank.FourOfAKind;
    tieBreakers = [groupValues[0], groupValues[1]]; // [FourVal, Kicker]
  } else if (groupCounts[0] === 3 && groupCounts[1] === 2) {
    rank = HandRank.FullHouse;
    tieBreakers = [groupValues[0], groupValues[1]]; // [ThreeVal, PairVal]
  } else if (isFlush) {
    rank = HandRank.Flush;
    tieBreakers = [...values]; // Compare all card values descending
  } else if (isStraight) {
    rank = HandRank.Straight;
    tieBreakers = [straightHighestValue];
  } else if (groupCounts[0] === 3) {
    rank = HandRank.ThreeOfAKind;
    tieBreakers = [groupValues[0], groupValues[1], groupValues[2]]; // [ThreeVal, Kicker1, Kicker2]
  } else if (groupCounts[0] === 2 && groupCounts[1] === 2) {
    rank = HandRank.TwoPair;
    tieBreakers = [groupValues[0], groupValues[1], groupValues[2]]; // [HighPair, LowPair, Kicker]
  } else if (groupCounts[0] === 2) {
    rank = HandRank.OnePair;
    tieBreakers = [groupValues[0], groupValues[1], groupValues[2], groupValues[3]]; // [Pair, K1, K2, K3]
  } else {
    rank = HandRank.HighCard;
    tieBreakers = [...values]; // Compare all card values descending
  }

  // Create numeric scores for comparison: 
  // We can represent comparison as a single number or lexicographically compare arrays.
  // We'll return an evaluation structure, and compare lexicographically in compareEvaluations.
  const score = rank * 1000000 + (tieBreakers[0] || 0) * 10000 + (tieBreakers[1] || 0) * 100 + (tieBreakers[2] || 0);

  return {
    rank,
    score,
    label: getHandLabel(rank),
    cards: sortedCards,
    tieBreakers,
  };
}

// Generate all combinations of k items from array
function combinations<T>(arr: T[], k: number): T[][] {
  const result: T[][] = [];
  function helper(start: number, combo: T[]) {
    if (combo.length === k) {
      result.push([...combo]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      helper(i + 1, combo);
      combo.pop();
    }
  }
  helper(0, []);
  return result;
}

// Compare two hand evaluations (returns > 0 if a wins, < 0 if b wins, 0 if tie)
export function compareEvaluations(a: HandEvaluation, b: HandEvaluation): number {
  if (a.rank !== b.rank) {
    return a.rank - b.rank;
  }
  
  // Same rank, compare tie breakers one by one
  const len = Math.min(a.tieBreakers.length, b.tieBreakers.length);
  for (let i = 0; i < len; i++) {
    if (a.tieBreakers[i] !== b.tieBreakers[i]) {
      return a.tieBreakers[i] - b.tieBreakers[i];
    }
  }
  return 0; // Absolute tie
}

// Evaluate the best 5-card hand out of 5 to 7 cards
export function evaluateBest5Of7(cards: Card[]): HandEvaluation {
  if (cards.length < 5) {
    // If fewer than 5 cards, evaluate what is available for simple display or return a dummy/partial eval
    const dummyEvaluation: HandEvaluation = {
      rank: HandRank.HighCard,
      score: 0,
      label: 'ハンド未確定',
      cards: [...cards],
      tieBreakers: cards.map(c => c.value).sort((a,b)=>b-a),
    };
    return dummyEvaluation;
  }

  const allCombos = combinations(cards, 5);
  let bestEval: HandEvaluation | null = null;

  for (const combo of allCombos) {
    const currentEval = evaluate5CardHand(combo);
    if (!bestEval || compareEvaluations(currentEval, bestEval) > 0) {
      bestEval = currentEval;
    }
  }

  return bestEval!;
}

// Help card symbols / text rendering helper
export function getSuitSymbol(suit: Suit): string {
  switch (suit) {
    case 'H': return '♥';
    case 'D': return '♦';
    case 'C': return '♣';
    case 'S': return '♠';
  }
}

export function getSuitColorClass(suit: Suit): string {
  switch (suit) {
    case 'H':
    case 'D':
      return 'text-red-500';
    case 'C':
    case 'S':
      return 'text-slate-800';
  }
}

export function getCardValueLabel(value: number): string {
  if (value <= 10) return String(value);
  switch (value) {
    case 11: return 'J';
    case 12: return 'Q';
    case 13: return 'K';
    case 14: return 'A';
    default: return '';
  }
}

export function getSuitNameJapanese(suit: Suit): string {
  switch (suit) {
    case 'H': return 'ハート';
    case 'D': return 'ダイヤ';
    case 'C': return 'クローバー';
    case 'S': return 'スペード';
  }
}
