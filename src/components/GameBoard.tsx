import { useState, useEffect, useRef } from 'react';
import { Player, Card, RoundPhase, GameState, HandRank, HandEvaluation, GameStats } from '../types';
import { generateDeck, evaluateBest5Of7, evaluate5CardHand, getSuitSymbol, getSuitColorClass, getCardValueLabel, compareEvaluations, shuffle } from '../utils/pokerEvaluator';
import { generatePokerAdvice, ActionAdvice } from '../utils/aiAdvisor';
import { 
  playDealCardSound, 
  playChipsSound, 
  playCheckSound, 
  playFoldSound, 
  playWinSound, 
  initAudioOnUserInteraction 
} from '../utils/audio';
import PlayerSeat from './PlayerSeat';
import CardView from './CardView';
import { 
  MessageSquare, 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  HelpCircle, 
  BookOpen, 
  FileText, 
  Play, 
  Coins, 
  Info, 
  Check, 
  X,
  ChevronRight,
  TrendingUp,
  Brain,
  Smile
} from 'lucide-react';

const INITIAL_STACK = 2000;
const SMALL_BLIND = 10;
const BIG_BLIND = 20;

const CPU_NAMES = ['ちーこ (狐巫女🦊)', 'レオン (執事猫🦁)', 'かぐや (月兎姫🐰)'];
const CPU_AVATARS = ['🦊✿', '🦁✦', '🐰🌸'];
const CPU_PERSONALITIES = ['conservative', 'aggressive', 'bluffer'] as const;

export default function GameBoard() {
  // Audio state
  const [isMuted, setIsMuted] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);

  // Statistics
  const [stats, setStats] = useState<GameStats>({
    handsPlayed: 0,
    handsWon: 0,
    biggestPotWon: 0,
    bestHandReached: 'なし',
    totalProfit: 0,
  });

  // Game coordinates state
  const [gameState, setGameState] = useState<GameState>({
    players: [],
    communityCards: [],
    deck: [],
    pot: 0,
    currentBet: 0,
    dealerIndex: 0,
    currentPlayerIndex: 0,
    lastActionPlayerIndex: 0,
    roundPhase: 'waiting',
    smallBlind: SMALL_BLIND,
    bigBlind: BIG_BLIND,
    minRaise: BIG_BLIND,
    gameLog: ['「ゲーム開始」ボタンを押してポーカーを始めましょう。'],
    winners: [],
    handCount: 0,
    discardPile: [],
    firstBidderIndex: null,
  });

  // Betting UI state
  const [raiseAmount, setRaiseAmount] = useState<number>(BIG_BLIND);
  const [showBetSlider, setShowBetSlider] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showCpuCards, setShowCpuCards] = useState(false); // Debug/cheat code toggle
  const [showAdvisor, setShowAdvisor] = useState(true);

  // Interactive card drawing choices state
  const [selectedCardIndices, setSelectedCardIndices] = useState<number[]>([]);
  const [hasDrawnIds, setHasDrawnIds] = useState<string[]>([]);

  // Active advice
  const [currentAdvice, setCurrentAdvice] = useState<ActionAdvice | null>(null);

  // Auto next-hand countdown state
  const [autoStartCountdown, setAutoStartCountdown] = useState<number | null>(null);

  // Auto scroll ref for log
  const logContainerRef = useRef<HTMLDivElement>(null);

  // Auto scroll logs on update
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [gameState.gameLog]);

  // Load stats from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('poker_game_stats');
    if (saved) {
      try {
        setStats(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // Sync stats back to localStorage
  const saveStats = (newStats: GameStats) => {
    setStats(newStats);
    localStorage.setItem('poker_game_stats', JSON.stringify(newStats));
  };

  // Sound play wrappers respecting mute state
  const playSnd = (fn: () => void) => {
    if (!isMuted) fn();
  };

  // Trigger Anime Stamp with automatic cleanup after 3 seconds
  const triggerPlayerStamp = (playerId: string, stamp: string) => {
    setGameState(prev => ({
      ...prev,
      players: prev.players.map(p => p.id === playerId ? { ...p, activeStamp: stamp } : p)
    }));
    setTimeout(() => {
      setGameState(prev => ({
        ...prev,
        players: prev.players.map(p => p.id === playerId && p.activeStamp === stamp ? { ...p, activeStamp: undefined } : p)
      }));
    }, 3000);
  };

  // Core visual game initializer
  const startNewGame = () => {
    initAudioOnUserInteraction();
    playSnd(playChipsSound);

    // Initialize 1 player (user) and 3 AI opponents
    const initialPlayers: Player[] = [
      {
        id: 'user',
        name: 'あなた (一姫風🐱)',
        avatar: '🐱🐾',
        chips: INITIAL_STACK,
        currentBet: 0,
        cards: [],
        isUser: true,
        isFolded: false,
        isAllIn: false,
        lastAction: 'idle',
        isDealer: false,
        isSmallBlind: false,
        isBigBlind: false,
        personality: 'balanced',
      } as Player,
      ...CPU_NAMES.map((name, idx) => ({
        id: `cpu-${idx}`,
        name,
        avatar: CPU_AVATARS[idx],
        chips: INITIAL_STACK,
        currentBet: 0,
        cards: [],
        isUser: false,
        isFolded: false,
        isAllIn: false,
        lastAction: 'allin', // initialized dummy then idle
        isDealer: false,
        isSmallBlind: false,
        isBigBlind: false,
        personality: CPU_PERSONALITIES[idx],
      } as Player)),
    ];

    // Immediately fix CPU initial states to clean idle rather than dummy
    initialPlayers.forEach((p, index) => {
      if (index > 0) p.lastAction = 'idle';
    });

    setGameState(prev => ({
      ...prev,
      players: initialPlayers,
      roundPhase: 'waiting',
      dealerIndex: 0,
      currentPlayerIndex: 0,
      gameLog: ['テーブルがセットアップされました。カードを配るか「次のハンド」を押してください。'],
    }));

    setGameStarted(true);
    setupHand(initialPlayers, 0);
  };

  // Setup/Reset a single Hand for Texas Hold'em
  const setupHand = (currentPlayers: Player[], nextDealerIdx: number) => {
    playSnd(playDealCardSound);

    const deck = generateDeck();
    const extraSetupLogs: string[] = [];

    // Reset players for new hand, automatically replenish chips back to INITIAL_STACK if they ran out!
    let updatedPlayers: Player[] = currentPlayers.map(p => {
      let currentChips = p.chips;
      if (currentChips <= 0) {
        currentChips = INITIAL_STACK;
        extraSetupLogs.push(`ℹ️ ${p.name} のチップがなくなったため、軍資金（🪙${INITIAL_STACK}）を自動補填しました。`);
      }
      return {
        ...p,
        chips: currentChips,
        cards: [],
        currentBet: 0,
        isFolded: false,
        isAllIn: false,
        lastAction: 'idle',
        lastActionAmount: undefined,
        isDealer: false,
        isSmallBlind: false,
        isBigBlind: false,
      } as Player;
    });

    const numPlayers = updatedPlayers.length;
    if (numPlayers <= 1) {
      setGameState(prev => ({
        ...prev,
        gameLog: [...prev.gameLog, 'ゲーム続行可能なプレイヤーが不足しています！'],
        roundPhase: 'ended',
      }));
      return;
    }

    const dealerIdx = nextDealerIdx % numPlayers;
    updatedPlayers[dealerIdx].isDealer = true;

    // Small blind position: (dealer + 1) % numPlayers
    // Big blind position: (dealer + 2) % numPlayers
    const sbIdx = (dealerIdx + 1) % numPlayers;
    const bbIdx = (dealerIdx + 2) % numPlayers;

    updatedPlayers[sbIdx].isSmallBlind = true;
    updatedPlayers[bbIdx].isBigBlind = true;

    // Apply blinds
    const sbAmount = Math.min(updatedPlayers[sbIdx].chips, SMALL_BLIND);
    updatedPlayers[sbIdx].chips -= sbAmount;
    updatedPlayers[sbIdx].currentBet = sbAmount;
    updatedPlayers[sbIdx].lastAction = 'blind';
    updatedPlayers[sbIdx].lastActionAmount = sbAmount;
    if (updatedPlayers[sbIdx].chips === 0) updatedPlayers[sbIdx].isAllIn = true;

    const bbAmount = Math.min(updatedPlayers[bbIdx].chips, BIG_BLIND);
    updatedPlayers[bbIdx].chips -= bbAmount;
    updatedPlayers[bbIdx].currentBet = bbAmount;
    updatedPlayers[bbIdx].lastAction = 'blind';
    updatedPlayers[bbIdx].lastActionAmount = bbAmount;
    if (updatedPlayers[bbIdx].chips === 0) updatedPlayers[bbIdx].isAllIn = true;

    const totalBlinds = sbAmount + bbAmount;

    // Deal precisely 2 cards to each player for Texas Hold'em
    let tempDeck = [...deck];
    updatedPlayers = updatedPlayers.map(p => {
      const cards = [tempDeck.pop()!, tempDeck.pop()!];
      return {
        ...p,
        cards,
      };
    });

    // Action starts clockwise after big blind
    const firstActorIdx = (bbIdx + 1) % numPlayers;

    setGameState(prev => ({
      ...prev,
      players: updatedPlayers,
      communityCards: [],
      deck: tempDeck,
      pot: totalBlinds,
      currentBet: BIG_BLIND,
      dealerIndex: dealerIdx,
      currentPlayerIndex: firstActorIdx,
      lastActionPlayerIndex: firstActorIdx,
      roundPhase: 'preflop', 
      minRaise: BIG_BLIND,
      winners: [],
      handCount: prev.handCount + 1,
      discardPile: [],
      firstBidderIndex: null,
      gameLog: [
        `--- 第${prev.handCount + 1}ハンド開始 ---`,
        ...extraSetupLogs,
        `親（ディーラー）は ${updatedPlayers[dealerIdx].name} です。`,
        `${updatedPlayers[sbIdx].name} がスモールブラインド（🪙${sbAmount}）を出しました。`,
        `${updatedPlayers[bbIdx].name} がビッグブラインド（🪙${bbAmount}）を出しました。`,
        `全員に 2枚 ずつ手札が配られました。`,
        `ビッグブラインドの左隣の ${updatedPlayers[firstActorIdx].name} からアクションを開始します。`,
      ],
    }));

    // Update statistics hands count
    saveStats({
      ...stats,
      handsPlayed: stats.handsPlayed + 1,
    });

    setSelectedCardIndices([]);
    setShowBetSlider(false);
  };

  // Dynamic Heuristic Advice Refresh for Texas Hold'em
  useEffect(() => {
    const user = gameState.players.find(p => p.isUser);
    if (user && user.cards.length === 2 && gameState.roundPhase !== 'waiting') {
      const advice = generatePokerAdvice(user.cards, gameState.communityCards);
      setCurrentAdvice(advice);
    } else {
      setCurrentAdvice(null);
    }
  }, [gameState.players, gameState.communityCards, gameState.roundPhase]);

  // Execute Player Action Handler
  const handlePlayerAction = (action: 'check' | 'call' | 'raise' | 'fold', amount = 0) => {
    initAudioOnUserInteraction();
    
    const players = [...gameState.players];
    const userIdx = players.findIndex(p => p.isUser);
    const user = players[userIdx];

    if (gameState.currentPlayerIndex !== userIdx || gameState.roundPhase === 'showdown') return;

    let success = false;
    let logMsg = '';
    let currentPot = gameState.pot;
    let highestBet = gameState.currentBet;
    let newBet = user.currentBet;
    let updatedFirstBidderIndex = gameState.firstBidderIndex;

    if (action === 'fold') {
      user.isFolded = true;
      user.lastAction = 'fold';
      success = true;
      logMsg = `あなた: ドロップ（フォールド）しました。`;
      playSnd(playFoldSound);
    } else if (action === 'check') {
      if (user.currentBet < highestBet) {
        return; // Can't pass/check if someone betted higher
      }
      user.lastAction = 'check';
      success = true;
      logMsg = `あなた: パス（チェック）しました。`;
      playSnd(playCheckSound);
    } else if (action === 'call') {
      const callDiff = highestBet - user.currentBet;
      const callAmount = Math.min(user.chips, callDiff);
      
      user.chips -= callAmount;
      user.currentBet += callAmount;
      currentPot += callAmount;
      newBet = user.currentBet;
      
      if (user.chips === 0) {
        user.isAllIn = true;
        user.lastAction = 'allin';
        logMsg = `あなた: 🪙${callAmount}をコールしてオールイン！`;
      } else {
        user.lastAction = 'call';
        user.lastActionAmount = callAmount;
        logMsg = `あなた: コール (🪙${callAmount}) しました。`;
      }
      
      success = true;
      playSnd(playChipsSound);
    } else if (action === 'raise') {
      const minNeededInputValue = amount;
      const chipsNeeded = minNeededInputValue - user.currentBet;

      if (chipsNeeded <= 0 || chipsNeeded > user.chips) {
        return;
      }

      user.chips -= chipsNeeded;
      user.currentBet = minNeededInputValue;
      currentPot += chipsNeeded;
      highestBet = minNeededInputValue;
      newBet = highestBet;

      // Check if this is the first bid of the round
      if (gameState.currentBet === 0 && updatedFirstBidderIndex === null) {
        updatedFirstBidderIndex = userIdx;
      }

      const biddingLabel = gameState.currentBet === 0 ? 'ビッド' : 'レイズ';

      if (user.chips === 0) {
        user.isAllIn = true;
        user.lastAction = 'allin';
        logMsg = `あなた: ${biddingLabel}して 🪙${minNeededInputValue} のオールイン！`;
      } else {
        user.lastAction = 'raise';
        user.lastActionAmount = chipsNeeded;
        logMsg = `あなた: ${biddingLabel} 🪙${minNeededInputValue} を場に出しました。`;
      }

      // Reset other active players' actions to seek response to new bid/raise
      players.forEach(p => {
        if (p.id !== user.id && !p.isFolded && !p.isAllIn) {
          p.lastAction = 'idle';
        }
      });

      success = true;
      playSnd(playChipsSound);
    }

    if (success) {
      setShowBetSlider(false);
      
      setGameState(prev => {
        const nextIdx = getNextActorIndex(userIdx, players, prev.lastActionPlayerIndex);
        const resolvedPhase = resolveRoundTransitions(players, nextIdx, prev.roundPhase, currentPot, highestBet, {
          ...prev,
          firstBidderIndex: updatedFirstBidderIndex
        });
        
        return {
          ...prev,
          players,
          pot: resolvedPhase.pot,
          currentBet: resolvedPhase.currentBet,
          currentPlayerIndex: resolvedPhase.nextIndex,
          lastActionPlayerIndex: resolvedPhase.lastActionPlayerIndex === -1 ? prev.lastActionPlayerIndex : resolvedPhase.lastActionPlayerIndex,
          roundPhase: resolvedPhase.phase,
          deck: resolvedPhase.deck,
          discardPile: resolvedPhase.discardPile,
          communityCards: resolvedPhase.communityCards,
          firstBidderIndex: updatedFirstBidderIndex,
          gameLog: [...prev.gameLog, logMsg, ...resolvedPhase.extraLogs],
        };
      });
    }
  };

  // Find next player index clockwise
  const getNextActorIndex = (currentIdx: number, players: Player[], lastActorIdx: number): number => {
    const numPlayers = players.length;
    let next = (currentIdx + 1) % numPlayers;
    
    // Loop through players until we find one that is active and eligible (not folded and not all-in)
    for (let i = 0; i < numPlayers; i++) {
      if (!players[next].isFolded && !players[next].isAllIn) {
        return next;
      }
      next = (next + 1) % numPlayers;
    }
    
    return next; // Fallback
  };

  // AI Bots Decision & play loops trigger
  useEffect(() => {
    if (gameState.currentPlayerIndex === -1 || gameState.roundPhase === 'waiting' || gameState.roundPhase === 'showdown' || gameState.roundPhase === 'ended') return;

    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (!currentPlayer) return;

    if (gameState.roundPhase === 'drawing') {
      if (currentPlayer.isUser) {
        // Human drawing turn
        return;
      }
      const cpuTimeout = setTimeout(() => {
        executeCpuDrawingTurn(gameState.currentPlayerIndex);
      }, 1300);
      return () => clearTimeout(cpuTimeout);
    }

    if (!currentPlayer.isUser) {
      // CPU Betting Turn
      const cpuTimeout = setTimeout(() => {
        executeCpuTurn(gameState.currentPlayerIndex);
      }, 1300);
      return () => clearTimeout(cpuTimeout);
    }
  }, [gameState.currentPlayerIndex, gameState.roundPhase]);

  // Helper: safely draw from deck, recycling discard pile if empty
  const drawCardFromDeck = (
    deck: Card[], 
    discardPile: Card[], 
    extraLogs: string[]
  ): { card: Card; deck: Card[]; discardPile: Card[] } => {
    let currentDeck = [...deck];
    let currentDiscard = [...discardPile];
    if (currentDeck.length === 0) {
      extraLogs.push('⚠️ 山札（ストック）が空になったため、捨て札をよくシャッフルして戻します！');
      currentDeck = shuffle(currentDiscard);
      currentDiscard = [];
    }
    const card = currentDeck.pop()!;
    return { card, deck: currentDeck, discardPile: currentDiscard };
  };

  // AI strategy to choose discarded indices
  const getCpuDiscardIndices = (cards: Card[]): number[] => {
    const evalRes = evaluate5CardHand(cards);
    const indices: number[] = [];
    const valuesToKeep = new Set<number>();

    // Ranks matching HandRank enum (0=HighCard, 1=OnePair, 2=TwoPair, 3=ThreeOfAKind, 4=Straight, 5=Flush, etc)
    if (evalRes.rank >= 4) {
      // Keep straight, flush, full house, 4 of a kind, straight flush - discard 0
      return [];
    } else if (evalRes.rank === 3) {
      // Three of a kind: Keep the triplet card values, discard the other 2 kickers
      const valCounts: { [key: number]: number } = {};
      cards.forEach(c => { valCounts[c.value] = (valCounts[c.value] || 0) + 1; });
      const tripsVal = Object.entries(valCounts).find(([v, count]) => count === 3)?.[0];
      if (tripsVal) {
        valuesToKeep.add(Number(tripsVal));
      }
    } else if (evalRes.rank === 2) {
      // Two pair: Keep the two pairs, discard the single kicker
      const valCounts: { [key: number]: number } = {};
      cards.forEach(c => { valCounts[c.value] = (valCounts[c.value] || 0) + 1; });
      Object.entries(valCounts).forEach(([v, count]) => {
        if (count === 2) {
          valuesToKeep.add(Number(v));
        }
      });
    } else if (evalRes.rank === 1) {
      // One pair: Keep the pair, discard the 3 kickers
      const valCounts: { [key: number]: number } = {};
      cards.forEach(c => { valCounts[c.value] = (valCounts[c.value] || 0) + 1; });
      const pairVal = Object.entries(valCounts).find(([v, count]) => count === 2)?.[0];
      if (pairVal) {
        valuesToKeep.add(Number(pairVal));
      }
    } else {
      // High card: Keep only the highest card, discard the other 4
      const sorted = [...cards].sort((a,b) => b.value - a.value);
      valuesToKeep.add(sorted[0].value);
    }

    cards.forEach((c, idx) => {
      if (!valuesToKeep.has(c.value)) {
        indices.push(idx);
      }
    });

    return indices;
  };

  // execution of drawing turn for CPU bots
  const executeCpuDrawingTurn = (cpuIdx: number) => {
    const players = [...gameState.players];
    const cpu = players[cpuIdx];
    let currentDeck = [...gameState.deck];
    let currentDiscard = [...gameState.discardPile];
    const extraLogs: string[] = [];

    const indicesToExchange = getCpuDiscardIndices(cpu.cards);
    const cpuDiscarded: Card[] = [];

    const newCpuCards = cpu.cards.map((c, idx) => {
      if (indicesToExchange.includes(idx)) {
        cpuDiscarded.push(c);
        const res = drawCardFromDeck(currentDeck, currentDiscard, extraLogs);
        currentDeck = res.deck;
        currentDiscard = res.discardPile;
        return res.card;
      }
      return c;
    });

    cpu.cards = newCpuCards;
    currentDiscard = [...currentDiscard, ...cpuDiscarded];

    const count = indicesToExchange.length;
    const logMsg = cpu.isDealer
      ? `【親の交換】親の ${cpu.name} が手札を ${count}枚 交換（ドロー）しました。`
      : `${cpu.name} が手札を ${count}枚 交換（ドロー）しました。`;

    playSnd(playDealCardSound);

    advanceDrawingTurn(cpu.id, players, currentDeck, currentDiscard, [...gameState.gameLog, logMsg, ...extraLogs]);
  };

  // User manual drawing handoff
  const handleUserDraw = (indicesToExchange: number[]) => {
    initAudioOnUserInteraction();
    
    const players = [...gameState.players];
    const user = players[0];
    let currentDeck = [...gameState.deck];
    let currentDiscard = [...gameState.discardPile];
    const extraLogs: string[] = [];

    const userDiscarded: Card[] = [];
    const newUserCards = user.cards.map((c, idx) => {
      if (indicesToExchange.includes(idx)) {
        userDiscarded.push(c);
        const res = drawCardFromDeck(currentDeck, currentDiscard, extraLogs);
        currentDeck = res.deck;
        currentDiscard = res.discardPile;
        return res.card;
      }
      return c;
    });

    user.cards = newUserCards;
    currentDiscard = [...currentDiscard, ...userDiscarded];

    const count = indicesToExchange.length;
    const logMsg = user.isDealer
      ? `【親の交換】親のあなた（😎）が手札を ${count}枚 交換しました。`
      : `あなた: 手札を ${count}枚 交換しました。`;

    playSnd(playDealCardSound);
    setSelectedCardIndices([]);

    advanceDrawingTurn('user', players, currentDeck, currentDiscard, [...gameState.gameLog, logMsg, ...extraLogs]);
  };

  // shift actor in drawing phase or trigger 2nd betting round
  const advanceDrawingTurn = (
    completePlayerId: string,
    players: Player[],
    deck: Card[],
    discardPile: Card[],
    updatedLogs: string[]
  ) => {
    const activePlayers = players.filter(p => !p.isFolded);
    const nextHasDrawnIds = [...hasDrawnIds, completePlayerId];
    setHasDrawnIds(nextHasDrawnIds);

    const dealerIdx = gameState.dealerIndex;
    const numPlayers = players.length;

    // Check if drawing phase is complete (all active players drawn)
    const allActiveDrawn = activePlayers.every(p => nextHasDrawnIds.includes(p.id));

    if (allActiveDrawn) {
      setHasDrawnIds([]);
      
      // Clear player turn bets & idle action statuses
      players.forEach(p => {
        if (!p.isFolded) {
          p.lastAction = 'idle';
          p.currentBet = 0;
        }
      });

      // Find start actor for 2nd round: priority starting at firstBidderIndex
      let firstActorIdx = gameState.firstBidderIndex !== null ? gameState.firstBidderIndex : (dealerIdx + 1) % numPlayers;
      if (players[firstActorIdx].isFolded || players[firstActorIdx].isAllIn) {
        firstActorIdx = getNextActorStartingIndex(dealerIdx, players);
      }

      setGameState(prev => ({
        ...prev,
        players,
        deck,
        discardPile,
        currentBet: 0,
        currentPlayerIndex: firstActorIdx,
        lastActionPlayerIndex: firstActorIdx, // loop anchor reset
        roundPhase: 'secondBetting',
        firstBidderIndex: prev.firstBidderIndex === null ? firstActorIdx : prev.firstBidderIndex,
        gameLog: [
          ...updatedLogs,
          `--- 2回目のビッド ---`,
          `手札交換ドローが全て完了いたしました。引き締まる2回目の極闘ビッドを開始します。`,
        ],
      }));
    } else {
      const currentIdx = players.findIndex(p => p.id === completePlayerId);
      let nextIdx = (currentIdx + 1) % numPlayers;
      while (players[nextIdx].isFolded || nextHasDrawnIds.includes(players[nextIdx].id)) {
        nextIdx = (nextIdx + 1) % numPlayers;
      }

      setGameState(prev => ({
        ...prev,
        players,
        deck,
        discardPile,
        currentPlayerIndex: nextIdx,
        gameLog: updatedLogs,
      }));
    }
  };

  // Heuristic Game Logic for CPU
  const executeCpuTurn = (cpuIdx: number) => {
    const players = [...gameState.players];
    const cpu = players[cpuIdx];
    
    if (cpu.isUser || cpu.isFolded || cpu.isAllIn) {
      setGameState(prev => ({
        ...prev,
        currentPlayerIndex: getNextActorIndex(cpuIdx, players, prev.lastActionPlayerIndex),
      }));
      return;
    }

    const currentBetToMatch = gameState.currentBet;
    const callDiff = currentBetToMatch - cpu.currentBet;

    // Personality coefficients
    let bluffChance = 0.05;
    let checkOddsMultiplier = 1.0;
    
    if (cpu.personality === 'aggressive') {
      bluffChance = 0.18;
      checkOddsMultiplier = 1.6;
    } else if (cpu.personality === 'conservative') {
      bluffChance = 0.01;
      checkOddsMultiplier = 0.6;
    } else if (cpu.personality === 'bluffer') {
      bluffChance = 0.28;
      checkOddsMultiplier = 1.2;
    }

    let chosenAction: 'check' | 'call' | 'raise' | 'fold' = 'fold';
    let raiseByAmount = 0;
    
    // Evaluate strength score based on Texas Hold'em phase
    let strengthScore = 30; // default base strength
    if (gameState.roundPhase === 'preflop') {
      const v1 = cpu.cards[0].value;
      const v2 = cpu.cards[1].value;
      const highVal = Math.max(v1, v2);
      const isPair = v1 === v2;
      const isSuited = cpu.cards[0].suit === cpu.cards[1].suit;
      const gap = Math.abs(v1 - v2);

      if (isPair) {
        strengthScore = highVal >= 10 ? 85 : 70;
      } else if (v1 >= 13 && v2 >= 13) {
        strengthScore = 75;
      } else if (highVal === 14) {
        strengthScore = isSuited || gap <= 2 ? 65 : 50;
      } else if (isSuited && gap === 1 && highVal >= 8) {
        strengthScore = 60;
      } else if (highVal <= 8 && gap >= 4 && !isSuited) {
        strengthScore = 12; // weak trash hand
      } else {
        strengthScore = 35;
      }
    } else {
      // Postflop (flop, turn, river)
      const combined = [...cpu.cards, ...gameState.communityCards];
      const handEval = evaluateBest5Of7(combined);
      // Max 100 strength score
      strengthScore = handEval.rank * 10 + 15;
      
      // Add some bonus for flush or straight draws during flop or turn
      if (gameState.communityCards.length < 5) {
        const suitCounts: { [key: string]: number } = {};
        combined.forEach(c => { suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1; });
        const maxSuitCount = Math.max(...Object.values(suitCounts));
        if (maxSuitCount === 4) strengthScore += 18; // Flush draw bonus
        
        const uniqueVals = Array.from(new Set(combined.map(c => c.value))).sort((a,b)=>a-b);
        let isStraightDraw = false;
        for (let i = 0; i <= uniqueVals.length - 4; i++) {
          if (uniqueVals[i+3] - uniqueVals[i] === 3) isStraightDraw = true;
        }
        if (isStraightDraw) strengthScore += 12; // Straight draw bonus
      }
    }

    strengthScore *= checkOddsMultiplier;

    const isBluffing = Math.random() < bluffChance;

    if (callDiff === 0) {
      if (strengthScore > 40 || isBluffing) {
        if (Math.random() < (cpu.personality === 'aggressive' ? 0.45 : 0.2) && cpu.chips > 10) {
          chosenAction = 'raise';
          const maxRaisePossible = Math.min(cpu.chips, Math.floor(gameState.pot * 0.5) + 20);
          raiseByAmount = Math.max(10, Math.floor(maxRaisePossible / 10) * 10);
        } else {
          chosenAction = 'check';
        }
      } else {
        chosenAction = 'check';
      }
    } else {
      if (strengthScore >= 70 || (isBluffing && Math.random() < 0.4)) {
        if (Math.random() < 0.35 && cpu.chips > (callDiff + 10)) {
          chosenAction = 'raise';
          const addAmt = Math.floor(Math.min(cpu.chips - callDiff, gameState.pot * 0.5) / 10) * 10;
          raiseByAmount = callDiff + Math.max(10, addAmt);
        } else {
          chosenAction = 'call';
        }
      } else if (strengthScore >= 30 || callDiff <= 10) {
        chosenAction = 'call';
      } else {
        chosenAction = 'fold';
      }
    }

    // Execute actions and logs
    let logMsg = '';
    let currentPot = gameState.pot;
    let highestBet = gameState.currentBet;
    let updatedFirstBidderIndex = gameState.firstBidderIndex;

    const biddingLabel = gameState.currentBet === 0 ? 'ビッド' : 'レイズ';

    if (chosenAction === 'fold') {
      cpu.isFolded = true;
      cpu.lastAction = 'fold';
      logMsg = `${cpu.name}: ドロップ（フォールド）しました。`;
      playSnd(playFoldSound);
    } else if (chosenAction === 'check') {
      cpu.lastAction = 'check';
      logMsg = `${cpu.name}: パス（チェック）しました。`;
      playSnd(playCheckSound);
    } else if (chosenAction === 'call') {
      const callAmount = Math.min(cpu.chips, callDiff);
      cpu.chips -= callAmount;
      cpu.currentBet += callAmount;
      currentPot += callAmount;
      
      if (cpu.chips === 0) {
        cpu.isAllIn = true;
        cpu.lastAction = 'allin';
        logMsg = `${cpu.name}: 🪙${callAmount} を出してコール・オールイン！`;
      } else {
        cpu.lastAction = 'call';
        cpu.lastActionAmount = callAmount;
        logMsg = `${cpu.name}: コール (🪙${callAmount}) しました。`;
      }
      playSnd(playChipsSound);
    } else if (chosenAction === 'raise') {
      const absoluteBetValue = currentBetToMatch + raiseByAmount;
      const neededChips = absoluteBetValue - cpu.currentBet;
      const actualCost = Math.min(cpu.chips, neededChips);
      const resultingAbsoluteBet = cpu.currentBet + actualCost;

      cpu.chips -= actualCost;
      cpu.currentBet = resultingAbsoluteBet;
      currentPot += actualCost;
      highestBet = Math.max(highestBet, resultingAbsoluteBet);

      if (gameState.currentBet === 0 && updatedFirstBidderIndex === null) {
        updatedFirstBidderIndex = cpuIdx;
      }

      if (cpu.chips === 0) {
        cpu.isAllIn = true;
        cpu.lastAction = 'allin';
        logMsg = `${cpu.name}: ${biddingLabel} 🪙${resultingAbsoluteBet} のオールイン！`;
      } else {
        cpu.lastAction = 'raise';
        cpu.lastActionAmount = actualCost;
        logMsg = `${cpu.name}: ${biddingLabel} 🪙${resultingAbsoluteBet} を場に出しました。`;
      }

      players.forEach(p => {
        if (p.id !== cpu.id && !p.isFolded && !p.isAllIn) {
          p.lastAction = 'idle';
        }
      });

      playSnd(() => playChipsSound('large'));
    }

    let autoStamp = 'pray';
    if (chosenAction === 'fold') {
      autoStamp = 'cry';
    } else if (chosenAction === 'check') {
      autoStamp = 'nico';
    } else if (chosenAction === 'call') {
      autoStamp = cpu.isAllIn ? 'allin' : 'pray';
    } else if (chosenAction === 'raise') {
      autoStamp = cpu.isAllIn ? 'allin' : cpu.personality === 'aggressive' ? 'doya' : 'pray';
    }
    triggerPlayerStamp(cpu.id, autoStamp);

    setGameState(prev => {
      const nextIdx = getNextActorIndex(cpuIdx, players, prev.lastActionPlayerIndex);
      const resolved = resolveRoundTransitions(players, nextIdx, prev.roundPhase, currentPot, highestBet, {
        ...prev,
        firstBidderIndex: updatedFirstBidderIndex
      });
      
      return {
        ...prev,
        players,
        pot: resolved.pot,
        currentBet: resolved.currentBet,
        currentPlayerIndex: resolved.nextIndex,
        lastActionPlayerIndex: resolved.lastActionPlayerIndex === -1 ? prev.lastActionPlayerIndex : resolved.lastActionPlayerIndex,
        roundPhase: resolved.phase,
        deck: resolved.deck,
        discardPile: resolved.discardPile,
        communityCards: resolved.communityCards,
        firstBidderIndex: updatedFirstBidderIndex,
        gameLog: [...prev.gameLog, logMsg, ...resolved.extraLogs],
      };
    });
  };

  // Decoupled Helper: resolves transitions between Texas Hold'em round phases
  const resolveRoundTransitions = (
    players: Player[], 
    nextIdx: number, 
    currentPhase: RoundPhase,
    currentPot: number,
    highestBet: number,
    stateContext: GameState
  ) => {
    let phase = currentPhase;
    let nextIndex = nextIdx;
    let pot = currentPot;
    let currentBet = highestBet;
    let lastActionPlayerIndex = -1;
    const extraLogs: string[] = [];

    const deckCopy = [...stateContext.deck];
    const discardPileCopy = [...stateContext.discardPile];

    // Count non-folded players
    const activePlayers = players.filter(p => !p.isFolded);
    const activeWithChips = activePlayers.filter(p => !p.isAllIn);

    // Scenario A: Everyone else folded. Instant win!
    if (activePlayers.length === 1) {
      const winner = activePlayers[0];
      extraLogs.push(`${winner.name} 以外のプレイヤーが全員降りた（ドロップした）ため、${winner.name} の勝利です！`);
      
      triggerShowdownEvaluation(players, pot, extraLogs, stateContext.communityCards);
      return {
        phase: 'showdown' as const,
        nextIndex: -1, // Stops game loops
        pot: 0,
        currentBet: 0,
        lastActionPlayerIndex: -1,
        extraLogs,
        deck: deckCopy,
        discardPile: discardPileCopy,
        communityCards: stateContext.communityCards,
      };
    }

    const roundComplete = checkBettingRoundComplete(players, currentBet, stateContext);

    if (roundComplete) {
      // Reset player current bets for next round
      players.forEach(p => {
        if (!p.isFolded) {
          p.lastAction = 'idle';
          p.currentBet = 0;
        }
      });
      currentBet = 0;

      // Determine starting player for post-flop betting (starts clockwise from Dealer's Left)
      let firstActorIdx = getNextActorStartingIndex(stateContext.dealerIndex, players);

      if (phase === 'preflop') {
        phase = 'flop';
        // Deal 3 Flop cards
        const flopCards = [deckCopy.pop()!, deckCopy.pop()!, deckCopy.pop()!];
        const nextCommunity = [...stateContext.communityCards, ...flopCards];
        
        extraLogs.push(`--- フロップ (FLOP) ---`);
        extraLogs.push(`共通カード（フロップ）が 3枚 開かれました：${flopCards.map(c => `${getSuitSymbol(c.suit)}${getCardValueLabel(c.value)}`).join(' ')}`);
        extraLogs.push(`${players[firstActorIdx].name} から新しいベッティングラウンドを開始します。`);

        return {
          phase: 'flop' as const,
          nextIndex: firstActorIdx,
          pot,
          currentBet: 0,
          lastActionPlayerIndex: firstActorIdx,
          extraLogs,
          deck: deckCopy,
          discardPile: discardPileCopy,
          communityCards: nextCommunity,
        };

      } else if (phase === 'flop') {
        phase = 'turn';
        // Deal 1 Turn card
        const turnCard = deckCopy.pop()!;
        const nextCommunity = [...stateContext.communityCards, turnCard];

        extraLogs.push(`--- ターン (TURN) ---`);
        extraLogs.push(`共通カード（ターン）が 1枚 追加されました：${getSuitSymbol(turnCard.suit)}${getCardValueLabel(turnCard.value)}`);
        extraLogs.push(`${players[firstActorIdx].name} からベッティングラウンドを開始します。`);

        return {
          phase: 'turn' as const,
          nextIndex: firstActorIdx,
          pot,
          currentBet: 0,
          lastActionPlayerIndex: firstActorIdx,
          extraLogs,
          deck: deckCopy,
          discardPile: discardPileCopy,
          communityCards: nextCommunity,
        };

      } else if (phase === 'turn') {
        phase = 'river';
        // Deal 1 River card
        const riverCard = deckCopy.pop()!;
        const nextCommunity = [...stateContext.communityCards, riverCard];

        extraLogs.push(`--- リバー (RIVER) ---`);
        extraLogs.push(`共通カード（リバー）の最後の 1枚 が追加されました：${getSuitSymbol(riverCard.suit)}${getCardValueLabel(riverCard.value)}`);
        extraLogs.push(`${players[firstActorIdx].name} から最終ベッティングラウンドを開始します。`);

        return {
          phase: 'river' as const,
          nextIndex: firstActorIdx,
          pot,
          currentBet: 0,
          lastActionPlayerIndex: firstActorIdx,
          extraLogs,
          deck: deckCopy,
          discardPile: discardPileCopy,
          communityCards: nextCommunity,
        };

      } else if (phase === 'river') {
        phase = 'showdown';
        extraLogs.push(`--- ショーダウン (SHOWDOWN) ---`);
        extraLogs.push(`全員がコール、パス、またはフォールドを完了しました。手札を公開し、勝敗を決定します！`);
        triggerShowdownEvaluation(players, pot, extraLogs, stateContext.communityCards);
        nextIndex = -1;

        return {
          phase: 'showdown' as const,
          nextIndex: -1,
          pot: 0,
          currentBet: 0,
          lastActionPlayerIndex: -1,
          extraLogs,
          deck: deckCopy,
          discardPile: discardPileCopy,
          communityCards: stateContext.communityCards,
        };
      }
    }

    // Special case check: If all active players or active players minus one are All-In,
    // players can no longer place bets! We can fast-forward all remaining cards directly to showdown.
    if (activeWithChips.length <= 1 && phase !== 'showdown' && phase !== 'ended') {
      let finalCommunity = [...stateContext.communityCards];
      let remainingToDeal = 5 - finalCommunity.length;
      if (remainingToDeal > 0) {
        extraLogs.push(`これ以上のベッティングが不可能なため、残りの共通カードを全て配布して即時ショーダウンへ移行します。`);
        for (let i = 0; i < remainingToDeal; i++) {
          finalCommunity.push(deckCopy.pop()!);
        }
      }
      phase = 'showdown';
      triggerShowdownEvaluation(players, pot, extraLogs, finalCommunity);
      nextIndex = -1;

      return {
        phase: 'showdown' as const,
        nextIndex: -1,
        pot: 0,
        currentBet: 0,
        lastActionPlayerIndex: -1,
        extraLogs,
        deck: deckCopy,
        discardPile: discardPileCopy,
        communityCards: finalCommunity,
      };
    }

    return {
      phase,
      nextIndex,
      pot,
      currentBet,
      lastActionPlayerIndex,
      extraLogs,
      deck: deckCopy,
      discardPile: discardPileCopy,
      communityCards: stateContext.communityCards,
    };
  };

  // Determine SB position or next active player to start postflop rounds
  const getNextActorStartingIndex = (dealerIdx: number, players: Player[]): number => {
    const numPlayers = players.length;
    let curr = (dealerIdx + 1) % numPlayers;
    for (let i = 0; i < numPlayers; i++) {
      if (!players[curr].isFolded && !players[curr].isAllIn) {
        return curr;
      }
      curr = (curr + 1) % numPlayers;
    }
    return dealerIdx; // Fallback
  };

  // Evaluate if the betting round is structurally satisfied
  const checkBettingRoundComplete = (players: Player[], highestBet: number, stateContext: GameState): boolean => {
    const active = players.filter(p => !p.isFolded && !p.isAllIn);
    
    if (active.length <= 1) return true;

    if (highestBet === 0) {
      return active.every(p => p.lastAction === 'check' || p.lastAction === 'fold');
    }

    // Everyone matched highest odds, and no one is idle
    const allMatched = active.every(p => p.currentBet === highestBet && p.lastAction !== 'idle');
    return allMatched;
  };

  // Execute Showdown Math, evaluate winner, share chips, update stats
  const triggerShowdownEvaluation = (
    players: Player[], 
    potSize: number,
    logArray: string[],
    finalCommunityCards: Card[]
  ) => {
    playSnd(playWinSound);

    const activePlayers = players.filter(p => !p.isFolded);
    
    let winners: Array<{ player: Player; evaluation?: HandEvaluation }> = [];
    let evaluated: Array<{ player: Player; evaluation: HandEvaluation }> = [];

    if (activePlayers.length === 1) {
      // Instant fold win (bluff works!)
      const loneWinner = activePlayers[0];
      logArray.push(`👑 ${loneWinner.name} がゲームを制し、対戦相手が全員降りたため不戦勝となりました！`);
      winners = [{ player: loneWinner }];
    } else {
      // Standard showdown comparison using Texas Hold'em evaluateBest5Of7
      evaluated = activePlayers.map(p => {
        const evaluation = evaluateBest5Of7([...p.cards, ...finalCommunityCards]);
        return { player: p, evaluation };
      });

      logArray.push(`【手役結果公開】`);
      evaluated.forEach(ev => {
        logArray.push(`${ev.player.name}: ${ev.evaluation.label}（${ev.player.cards.map(c => `${getSuitSymbol(c.suit)}${getCardValueLabel(c.value)}`).join(' ')}）`);
      });

      evaluated.forEach(current => {
        if (winners.length === 0) {
          winners = [current];
        } else {
          // Compare hands
          const compare = compareEvaluations(current.evaluation, winners[0].evaluation!);
          if (compare > 0) {
            winners = [current]; // new absolute king
          } else if (compare === 0) {
            winners.push(current); // split pot tie
          }
        }
      });
    }

    // Share pot chips among winners
    const shareAmount = Math.floor(potSize / winners.length);
    const remainingChumpChange = potSize % winners.length;

    const winnerInstances = winners.map((w, idx) => {
      const isFirst = idx === 0;
      const finalAmount = shareAmount + (isFirst ? remainingChumpChange : 0);
      const ply = players.find(p => p.id === w.player.id)!;
      ply.chips += finalAmount;
      
      if (w.evaluation) {
        logArray.push(`👑 ${ply.name} が【${w.evaluation.label}】で勝利！ 🪙${finalAmount}を獲得しました！`);
      } else {
        logArray.push(`👑 ${ply.name} が勝利！ 🪙${finalAmount}を獲得しました！`);
      }
      return {
        playerId: ply.id,
        handEval: w.evaluation,
        amountWon: finalAmount,
      };
    });

    // Check user specifically for stats
    const userWinner = winners.find(w => w.player.isUser);
    const userStrength = evaluated.find(ev => ev.player.isUser);
    
    let isUserWonHand = !!userWinner;
    let userWonAmount = userWinner ? (shareAmount + (winners[0].player.isUser ? remainingChumpChange : 0)) : 0;
    
    const nextStats = { ...stats };
    nextStats.handsWon = isUserWonHand ? stats.handsWon + 1 : stats.handsWon;
    
    if (userWonAmount > stats.biggestPotWon) {
      nextStats.biggestPotWon = userWonAmount;
    }
    
    if (userStrength) {
      nextStats.bestHandReached = userStrength.evaluation.label;
    }

    // Calculate total profit net tracking
    const userIdInstance = players.find(p => p.isUser)!;
    nextStats.totalProfit = userIdInstance.chips - INITIAL_STACK;

    saveStats(nextStats);

    // Auto trigger anime stamps for showdown outcomes (winners celebration & losers disappointment)
    setTimeout(() => {
      winners.forEach(w => {
        triggerPlayerStamp(w.player.id, Math.random() < 0.5 ? 'nico' : 'doya');
      });
      activePlayers.forEach(ap => {
        if (!winners.some(w => w.player.id === ap.id)) {
          triggerPlayerStamp(ap.id, Math.random() < 0.5 ? 'cry' : 'gahn');
        }
      });
    }, 400);

    setGameState(prev => ({
      ...prev,
      winners: winnerInstances,
      roundPhase: 'showdown',
      currentPlayerIndex: -1,
      pot: 0,
      communityCards: finalCommunityCards,
    }));
  };

  // Progress to next round helper
  const nextHandBtnTrigger = () => {
    setAutoStartCountdown(null);
    const nextDealerIdx = (gameState.dealerIndex + 1) % gameState.players.length;
    setupHand(gameState.players, nextDealerIdx);
  };

  // Auto-start next hand countdown when entering showdown
  useEffect(() => {
    if (gameState.roundPhase === 'showdown') {
      setAutoStartCountdown(5); // Showdown auto-start next hand countdown set to 5 seconds
    } else {
      setAutoStartCountdown(null);
    }
  }, [gameState.roundPhase]);

  useEffect(() => {
    if (autoStartCountdown === null) return;
    if (autoStartCountdown <= 0) {
      nextHandBtnTrigger();
      setAutoStartCountdown(null);
      return;
    }
    const timer = setTimeout(() => {
      setAutoStartCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoStartCountdown]);

  // Full reset (wipes statistics too)
  const masterReset = () => {
    localStorage.removeItem('poker_game_stats');
    setStats({
      handsPlayed: 0,
      handsWon: 0,
      biggestPotWon: 0,
      bestHandReached: 'なし',
      totalProfit: 0,
    });
    startNewGame();
  };

  const user = gameState.players.find(p => p.isUser);
  const isUserTurn = gameState.currentPlayerIndex !== -1 && gameState.players[gameState.currentPlayerIndex]?.isUser;
  const systemStatusMessage = () => {
    if (gameState.currentPlayerIndex === -1) {
      if (gameState.roundPhase === 'showdown') {
        const winningNames = gameState.winners.map(w => {
          const p = gameState.players.find(pl => pl.id === w.playerId);
          return p ? p.name : '';
        }).join(', ');
        return `🌟 ショーダウン結審っ！ 👑 ${winningNames}ちゃん の大勝利だよーっ！おめでとうっ🎊✨ 「次のハンド」進んで次のわくわく対決にいこっ🎀`;
      }
      return '🎀 アリーナ待機中だよぉ〜！みんなでうたを歌って楽しみにまっててね🎵';
    }
    const curr = gameState.players[gameState.currentPlayerIndex];
    if (curr.isUser) {
      if (gameState.roundPhase === 'drawing') {
        return '🌸 あなた（😎）のドローチェンジ番だよっ！チェンジしたい不要カードをぽちっと選んで「交換する」を押してね✨';
      }
      return '💓 あなた（😎）の出番だよーっ！お星様みたいにドキドキわくわくなアクション（行動）を選んでねっ🎀';
    }
    if (gameState.roundPhase === 'drawing') {
      return `🌱 ${curr.name}ちゃんが一生懸命カードを選んでチェンジ中だよぉ…！どんな手役にしてくるか、お楽しみにねっ⏳✨`;
    }
    return `🐾 ${curr.name}ちゃんがお指をくわえてパタパタお悩み中だよお…！なにを繰り出すのかな、ワクワクだねお友達っ🤖🎵`;
  };

  return (
    <div className="flex flex-col lg:flex-row w-full max-w-7xl mx-auto gap-4 p-3 md:p-6 select-none font-sans" id="texas-holdem-game-container">
      {/* LEFT: Gamefelt Table and Action boards */}
      <div className="flex-1 flex flex-col gap-4">
        {/* BRAND NAVBAR HEADER */}
        <div className="bg-white border-3 border-pink-200 rounded-[24px] p-4 flex flex-wrap items-center justify-between shadow-[0_8px_20px_-3px_rgba(244,63,94,0.06)] gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-[#FF5E97] to-[#FF8DA7] text-white flex items-center justify-center text-xl shadow-md border-2 border-white font-black shrink-0 rotate-3">
              ♣
            </div>
            <div>
              <h1 className="text-sm md:text-base font-black text-pink-600 tracking-tight">
                本格ポーカーバトル！ぷち闘ポーカー 👑
              </h1>
              <p className="text-[10px] md:text-2xs text-slate-500 font-sans font-bold">
                対局数: {gameState.handCount}回目 | 参加アンティ: 🪙1枚 | 残り山札: {gameState.deck.length}枚
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-2.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-500 border border-pink-100 transition-all active:scale-95"
              title="サウンド切替"
              id="mute-sound-btn"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setShowRules(!showRules)}
              className={`p-2.5 rounded-xl border-2 transition-all flex items-center gap-1.5 text-xs font-black active:scale-95 ${
                showRules 
                  ? 'bg-amber-400 border-amber-550 text-slate-950 shadow-sm' 
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-600 border-amber-100'
              }`}
              id="rules-guide-toggle"
            >
              <BookOpen className="h-4 w-4" />
              <span className="hidden sm:inline">ポーカー役の手ほどき</span>
            </button>
            
            <button
              onClick={() => setShowCpuCards(!showCpuCards)}
              className={`p-2.5 rounded-xl border z-20 text-xs transition-all active:scale-95 ${
                showCpuCards
                  ? 'bg-rose-500 text-white border-rose-600 animate-pulse'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-400 border-slate-200'
              }`}
              title="デバッグモード：CPUの手札を見透かします"
              id="debug-cheat-btn"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            {gameStarted && (
              <button
                onClick={masterReset}
                className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 hover:scale-103 text-white border-2 border-white text-xs font-black flex items-center gap-1 shadow-sm transition-all"
                id="master-reset-btn"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>リセット</span>
              </button>
            )}
          </div>
        </div>

        {/* NOT STARTED SCREEN GREETING CARD */}
        {!gameStarted ? (
          <div className="bg-white border-3 border-pink-200 rounded-[36px] p-8 text-center flex flex-col items-center justify-center min-h-[510px] shadow-[0_15px_30px_rgba(244,63,94,0.06)] relative overflow-hidden animate-fade-in animate-scale-up">
            {/* Elegant visual backdrop */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,182,193,0.2)_0%,transparent_75%)] pointer-events-none" />
            
            {/* Checkered pattern background */}
            <div className="absolute inset-0 opacity-[0.03] bg-[linear-gradient(45deg,#000_25%,transparent_25%),linear-gradient(-45deg,#000_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#000_75%),linear-gradient(-45deg,transparent_75%,#000_75%)] bg-[size:20px_20px] pointer-events-none" />

            <div className="h-24 w-24 rounded-[28px] bg-gradient-to-tr from-[#FF5E97] to-[#FFB38D] text-white flex items-center justify-center text-5xl font-black shadow-lg border-4 border-white mb-6 shrink-0 rotate-6 hover:rotate-12 hover:scale-105 transition-all duration-300 cursor-pointer">
              ♣
            </div>
            
            <h2 className="text-2xl md:text-3xl font-black text-pink-600 mb-3 tracking-snug">
              本格ポーカーバトル！<br className="sm:hidden"/>ぷち闘ポーカー 👑
            </h2>
            <p className="text-slate-600 max-w-sm text-xs sm:text-sm mb-5 leading-relaxed font-bold">
              可愛いなかまたちと駆け引き勝負！自分の手札2枚と共通カード5枚を組み合わせて、最強の役を作りましょう！
            </p>
            <p className="text-pink-500 max-w-md text-xs mb-8 leading-relaxed font-extrabold bg-pink-50/70 px-5 py-3 rounded-2xl border border-pink-100">
              ブラフ（ハッタリ）と巧みなベットを駆使して、ライバルからチップを全取りする快感がやみつきに！💖
            </p>

            <button
              onClick={startNewGame}
              className="px-10 py-4 bg-gradient-to-r from-[#FF5E97] to-[#FF8DA7] hover:from-[#FF4E8D] hover:to-[#FF7DA0] text-white font-black rounded-3xl shadow-[0_8px_20px_rgba(255,94,151,0.35)] border-3 border-white transform active:scale-95 transition-all flex items-center gap-2.5 text-base"
              id="start-poker-btn"
            >
              <Play className="h-5 w-5 fill-white" />
              対戦スタート！✨
            </button>
          </div>
        ) : (
          /* POP ANIMATED SWEETS table ARENA */
          <div className="relative w-full min-h-[590px] md:min-h-[630px] lg:min-h-[665px] bg-gradient-to-b from-[#FFF4F7] via-[#FFEBF1] to-[#FFE2EA] border-[12px] border-[#FFA5C0] rounded-[80px] shadow-[0_12px_36px_rgba(255,94,151,0.22),inset_0_4px_30px_rgba(255,255,255,0.85)] flex flex-col items-center justify-between p-4 overflow-hidden" id="poker-felt-table">
            
            {/* Sparkles and star grids decoration */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,182,193,0.25)_0%,transparent_85%)] pointer-events-none" />
            <div className="absolute top-4 left-6 text-pink-500/80 text-2xs font-extrabold select-none tracking-widest animate-pulse">🍭 SWEETS CHIPS FIELD</div>
            <div className="absolute bottom-4 right-6 text-indigo-500/80 text-2xs font-extrabold select-none tracking-widest animate-pulse delay-700">✨ ぷち闘ポーカー・アリーナ</div>
            
            {/* Beautiful concentric borders */}
            <div className="absolute inset-4 border-2 border-dashed border-white/60 rounded-[64px]" />
            <div className="absolute inset-8 border border-pink-205/30 rounded-[56px] pointer-events-none" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4/5 h-2/3 border border-pink-300/10 rounded-full blur-xs pointer-events-none" />

            {/* SEAT 2: TOP PLAYER (Leon) - Upper top */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 scale-[0.76] sm:scale-95 md:scale-100 animate-fade-in">
              {gameState.players[2] && (
                <PlayerSeat
                  player={gameState.players[2]}
                  isCurrent={gameState.currentPlayerIndex === 2}
                  roundPhase={gameState.roundPhase}
                  communityCards={gameState.communityCards}
                  showCpuCards={showCpuCards}
                  isWinner={gameState.winners.some(w => w.playerId === 'cpu-1')}
                  wonAmount={gameState.winners.find(w => w.playerId === 'cpu-1')?.amountWon}
                />
              )}
            </div>

            {/* SEAT 1: LEFT PLAYER (Chiko) - Shifted way up */}
            <div className="absolute left-1 top-[25%] z-10 scale-[0.72] sm:scale-85 md:scale-95">
              {gameState.players[1] && (
                <PlayerSeat
                  player={gameState.players[1]}
                  isCurrent={gameState.currentPlayerIndex === 1}
                  roundPhase={gameState.roundPhase}
                  communityCards={gameState.communityCards}
                  showCpuCards={showCpuCards}
                  isWinner={gameState.winners.some(w => w.playerId === 'cpu-0')}
                  wonAmount={gameState.winners.find(w => w.playerId === 'cpu-0')?.amountWon}
                />
              )}
            </div>

            {/* SEAT 3: RIGHT PLAYER (Kaguya) - Shifted way up */}
            <div className="absolute right-1 top-[25%] z-10 scale-[0.72] sm:scale-85 md:scale-95">
              {gameState.players[3] && (
                <PlayerSeat
                  player={gameState.players[3]}
                  isCurrent={gameState.currentPlayerIndex === 3}
                  roundPhase={gameState.roundPhase}
                  communityCards={gameState.communityCards}
                  showCpuCards={showCpuCards}
                  isWinner={gameState.winners.some(w => w.playerId === 'cpu-2')}
                  wonAmount={gameState.winners.find(w => w.playerId === 'cpu-2')?.amountWon}
                />
              )}
            </div>

            {/* CENTER FELT COMPONENT: 5 Community Cards of Texas Hold'em */}
            <div className="absolute top-[48%] left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center gap-2 md:gap-3 z-12 w-auto">
              
              {/* CURRENT POT SUM */}
              {gameState.pot > 0 && (
                <div className="bg-white/95 backdrop-blur-sm px-4.5 py-1.5 rounded-full border-2 border-pink-400 text-pink-600 font-extrabold shadow-md flex items-center gap-2 transform hover:scale-103 transition-transform">
                  <Coins className="h-4 w-4 text-amber-500 fill-amber-400/20 animate-[bounce_1.5s_infinite_alternate]" />
                  <span className="text-[10px] md:text-2xs font-extrabold tracking-wider text-pink-500">アリーナ総ポット:</span>
                  <span className="font-sans text-xs md:text-sm text-amber-500 font-black">🪙{gameState.pot}</span>
                </div>
              )}

              {/* FIVE COMMUNITY CARDS BOARD */}
              <div className="flex flex-col items-center p-3 sm:p-4 bg-white/95 border-3 border-pink-200 rounded-[32px] shadow-[0_8px_20px_-4px_rgba(255,94,151,0.1)] gap-1.5 min-w-[270px] sm:min-w-[420px] md:min-w-[480px]">
                <div className="flex gap-1.5 sm:gap-2 items-center justify-center">
                  {[0, 1, 2, 3, 4].map(idx => {
                    const card = gameState.communityCards[idx];
                    return (
                      <div key={idx} className="relative flex flex-col items-center">
                        {card ? (
                          <CardView
                            card={card}
                            faceUp={true}
                            className="scale-75 sm:scale-95 md:scale-100 filter drop-shadow hover:rotate-2 origin-center"
                          />
                        ) : (
                          <div className="w-11 h-16 sm:w-16 sm:h-22 md:w-18 md:h-25 rounded-2xl border-2 border-dashed border-pink-200 bg-pink-50/20 flex flex-col items-center justify-center text-pink-300 font-sans select-none gap-0.5">
                            <span className="text-sm md:text-base font-black">?</span>
                            <span className="text-[8px] md:text-[9px] font-black tracking-widest text-[#FFA5C0]/85 uppercase">
                              {idx <= 2 ? 'Flop' : idx === 3 ? 'Turn' : 'River'}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* HEURISTIC ACTION SPEECH CONTAINER */}
              <div className="bg-white/95 py-1.5 px-4 rounded-full border-2 border-pink-300 text-[10px] md:text-xs font-black text-pink-600 flex items-center justify-center text-center max-w-sm shadow-sm">
                <Info className="h-3.5 w-3.5 mr-1.5 text-pink-500 shrink-0" />
                <span>{systemStatusMessage()}</span>
              </div>
            </div>

            {/* SEAT 0: BOTTOM USER PLAYER - Pinned to bottom comfortably */}
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-10 scale-[0.78] sm:scale-[0.9] md:scale-100">
              {gameState.players[0] && (
                <PlayerSeat
                  player={gameState.players[0]}
                  isCurrent={gameState.currentPlayerIndex === 0}
                  roundPhase={gameState.roundPhase}
                  communityCards={gameState.communityCards}
                  showCpuCards={true}
                  isWinner={gameState.winners.some(w => w.playerId === 'user')}
                  wonAmount={gameState.winners.find(w => w.playerId === 'user')?.amountWon}
                />
              )}
            </div>
          </div>
        )}

        {/* CONTROLLER MODULE: Action selectors */}
        {gameStarted && (
          <div className="bg-white border-3 border-pink-200 rounded-[24px] p-5 shadow-[0_8px_20px_-3px_rgba(244,63,94,0.06)] flex flex-col gap-4">

            {/* ANIME EMOTE STAMPS SYSTEM PANEL (雀魂風スタンプ送信) */}
            <div className="flex flex-wrap items-center justify-between p-4 bg-pink-50/55 rounded-2xl border-2 border-pink-100 gap-3">
              <div className="flex items-center gap-1.5 text-xs text-pink-600 font-black">
                <Smile className="h-4.5 w-4.5 text-pink-500 animate-bounce" />
                <span>コミュニケーションスタンプ：</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'nico', label: '🌸にこにこ', col: 'hover:bg-pink-50 hover:text-pink-600 border-pink-200 hover:border-pink-400' },
                  { id: 'pun', label: '💢おこ', col: 'hover:bg-red-50 hover:text-red-600 border-red-200 hover:border-red-400' },
                  { id: 'cry', label: '🥺はわわ', col: 'hover:bg-sky-50 hover:text-sky-600 border-sky-200 hover:border-sky-400' },
                  { id: 'doya', label: '😏ドヤァ', col: 'hover:bg-amber-55 hover:text-amber-700 border-amber-205 hover:border-amber-400' },
                  { id: 'allin', label: '🔥全賭！', col: 'hover:bg-rose-50 hover:text-rose-600 border-rose-200 hover:border-rose-400' },
                  { id: 'pray', label: '✨祈り', col: 'hover:bg-teal-50 hover:text-teal-650 border-teal-200 hover:border-teal-400' },
                  { id: 'gahn', label: '😱がーん', col: 'hover:bg-indigo-50 hover:text-indigo-600 border-indigo-200 hover:border-indigo-405' }
                ].map(st => (
                  <button
                    key={st.id}
                    onClick={() => triggerPlayerStamp('user', st.id)}
                    className={`px-3 py-1.5 text-2xs font-extrabold rounded-xl bg-white border-2 hover:shadow-xs transition-all text-slate-700 active:scale-95 ${st.col}`}
                    title="スタンプを他プレイヤーに送信！"
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
            
            {/* Showdown Navigation / Finish Hand Panel */}
            {gameState.roundPhase === 'showdown' && (
              <div className="flex flex-col md:flex-row items-center justify-between bg-amber-50/50 border-2 border-amber-200 p-3.5 rounded-2xl gap-3">
                <div className="flex items-center gap-2 text-amber-800">
                  <Coins className="h-5 w-5 text-amber-500 fill-amber-400/20 animate-bounce" />
                  <span className="text-xs font-extrabold">
                    勝負が決まりました！勝者にチップが分配されました🎀
                  </span>
                </div>
                <button
                  onClick={nextHandBtnTrigger}
                  className="px-6 py-3 bg-amber-400 hover:bg-amber-500 text-slate-950 font-black rounded-xl shadow-md border-2 border-white flex items-center gap-2 transition-all text-xs active:scale-95"
                  id="next-hand-btn"
                >
                  <span className="flex items-center gap-1">
                    次のハンドへ {autoStartCountdown !== null && <span className="bg-slate-950/15 px-1.5 py-0.5 rounded-md font-mono text-xs">{autoStartCountdown}秒後に自動開始</span>}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Bankrupt Recovery Button */}
            {user && user.chips <= 0 && gameState.roundPhase === 'ended' && (
              <div className="bg-rose-55 border-2 border-rose-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex flex-col text-left">
                  <span className="text-sm font-black text-rose-700">
                    チップがなくなってしまいました（自己破産）💦
                  </span>
                  <span className="text-xs text-rose-500 font-bold">
                    全員のチップを復活（リセット）させて、再戦に挑みましょう！
                  </span>
                </div>
                <button
                  onClick={masterReset}
                  className="px-5 py-2.5 bg-gradient-to-r from-red-500 to-rose-500 text-white font-black rounded-xl text-xs hover:to-rose-400 border-2 border-white shadow-md active:scale-95 transition-all"
                  id="bankrupt-reset-btn"
                >
                  お小遣いを請求する（🪙2000に戻す）
                </button>
              </div>
            )}

            {/* Turn Interaction Panel */}
            {isUserTurn && user && (
              <div className="flex flex-col gap-3">
                
                {/* DRAWING EXCHANGE CONTROL HUD */}
                {gameState.roundPhase === 'drawing' ? (
                  <div className="bg-pink-50/50 p-4.5 rounded-2xl border-2 border-pink-100 animate-fade-in text-center flex flex-col items-center gap-3">
                    <div className="flex items-center gap-2 text-pink-600">
                      <HelpCircle className="h-5 w-5 text-pink-500 animate-pulse" />
                      <span className="text-xs md:text-sm font-black">カード選別（チェンジ・ドロー）をおこないます</span>
                    </div>
                    <p className="text-slate-600 text-2xs md:text-xs font-bold leading-relaxed">
                      自分の手札から不要なカードをタップして「交換する」を押してください。<br/>
                      （現在: <strong className="text-pink-600 font-sans text-xs bg-pink-100 px-2 py-0.5 rounded-md">{selectedCardIndices.length}枚</strong> 選択されています）
                    </p>
                    
                    <div className="flex gap-3 justify-center w-full max-w-md mt-2">
                      <button
                        onClick={() => handleUserDraw([])}
                        className="flex-1 py-3 px-4 bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-55 rounded-2xl text-xs font-bold shadow-sm transition active:scale-95"
                        id="draw-pass-btn"
                      >
                        スルーする (交換しない)
                      </button>
                      <button
                        onClick={() => handleUserDraw(selectedCardIndices)}
                        className="flex-1 py-3 px-4 bg-gradient-to-r from-pink-500 to-rose-450 hover:from-pink-400 hover:to-rose-405 text-white font-black rounded-2xl text-xs transition shadow-md border-2 border-white active:scale-95"
                        id="draw-execute-btn"
                      >
                        選択中の{selectedCardIndices.length}枚をドロー！
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Raise Slider Drawer */}
                    {showBetSlider && (
                      <div className="bg-pink-50/60 p-4 rounded-2xl border-2 border-pink-100 animate-fade-in">
                        <div className="flex justify-between items-center mb-2.5">
                          <span className="text-xs font-black text-pink-700">レイズ額の決定</span>
                          <span className="text-sm font-sans font-black text-pink-600">🪙{raiseAmount}</span>
                        </div>

                        <div className="flex items-center gap-4 mb-4">
                          <span className="text-2xs text-slate-500 font-bold">🪙{Math.max(gameState.currentBet + gameState.minRaise, BIG_BLIND)}</span>
                          <input
                            type="type" // wait keep custom style sliding
                            hidden // wait let's use input standard slider customizer
                          />
                          <input
                            type="range"
                            min={Math.max(gameState.currentBet + gameState.minRaise, 10)}
                            max={user.chips + user.currentBet} // All-In is ceiling
                            step={10}
                            value={raiseAmount}
                            onChange={(e) => setRaiseAmount(Number(e.target.value))}
                            className="flex-1 accent-pink-500 cursor-pointer"
                            id="bet-range-slider"
                          />
                          <span className="text-2xs text-slate-500 font-bold">🪙{user.chips + user.currentBet} (All-in)</span>
                        </div>

                        {/* Quick chips templates */}
                        <div className="flex flex-wrap gap-2 mb-4 justify-center">
                          {[
                            { label: '3BB', val: BIG_BLIND * 3 },
                            { label: '5BB', val: BIG_BLIND * 5 },
                            { label: 'ハーフポット', val: Math.max(BIG_BLIND * 3, Math.floor(gameState.pot * 0.5)) },
                            { label: 'ポットベット', val: Math.max(BIG_BLIND * 3, gameState.pot) },
                            { label: 'オールイン', val: user.chips + user.currentBet },
                          ].map((item, idx) => {
                            const isApplicable = item.val >= (gameState.currentBet + gameState.minRaise) && item.val <= (user.chips + user.currentBet);
                            return (
                              <button
                                key={idx}
                                disabled={!isApplicable}
                                onClick={() => {
                                    setRaiseAmount(item.val);
                                    playSnd(playChipsSound);
                                }}
                                className={`px-3 py-1.5 text-2xs font-extrabold rounded-xl border-2 transition-all ${
                                  isApplicable 
                                    ? 'bg-white border-pink-100 text-pink-600 hover:bg-pink-50 hover:border-pink-300' 
                                    : 'opacity-40 bg-white/40 border-slate-100 text-slate-400'
                                }`}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => setShowBetSlider(false)}
                            className="flex-1 py-2.5 bg-white border-2 border-slate-250 text-slate-600 hover:bg-slate-55 rounded-xl text-xs font-black transition flex items-center justify-center gap-1 active:scale-95"
                            id="cancel-bet-btn"
                          >
                            <X className="h-4 w-4" />
                            戻る
                          </button>
                          <button
                            onClick={() => handlePlayerAction('raise', raiseAmount)}
                            className="flex-1 py-2.5 bg-[#FF5E97] text-white hover:bg-[#FF4E8D] font-black rounded-xl text-xs transition flex items-center justify-center gap-1 shadow-md border-2 border-white active:scale-95"
                            id="confirm-raise-btn"
                          >
                            <Check className="h-4 w-4" />
                            確定 (🪙{raiseAmount})
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Primary Button Selectors row */}
                    {!showBetSlider && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {/* FOLD BUTTON */}
                        <button
                          onClick={() => handlePlayerAction('fold')}
                          className="py-3 px-4 bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-600 hover:text-rose-700 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center gap-0.5 group shadow-xs active:scale-95"
                          id="action-fold-btn"
                        >
                          <span className="text-[9px] text-rose-500 uppercase font-bold tracking-wider">Drop</span>
                          <span className="text-xs">ドロップ (降りる)</span>
                        </button>

                        {/* CHECK BUTTON: Only visible if no bet pending */}
                        {user.currentBet === gameState.currentBet ? (
                          <button
                            onClick={() => handlePlayerAction('check')}
                            className="py-3 px-4 bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 text-sky-600 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center gap-0.5 shadow-xs active:scale-95"
                            id="action-check-btn"
                          >
                            <span className="text-[9px] text-sky-500 uppercase font-bold tracking-wider">Pass</span>
                            <span className="text-xs">パス (チェック)</span>
                          </button>
                        ) : (
                          /* CALL BUTTON */
                          <button
                            onClick={() => handlePlayerAction('call')}
                            className="py-3 px-4 bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-200 text-emerald-600 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center gap-0.5 shadow-xs active:scale-95"
                            id="action-call-btn"
                          >
                            <span className="text-[9px] text-emerald-500 uppercase font-bold tracking-wider">Call</span>
                            <span className="text-xs">
                              コール (🪙{gameState.currentBet - user.currentBet})
                            </span>
                          </button>
                        )}

                        {/* RAISE BUTTON */}
                        <button
                          onClick={() => {
                            const minRaisePossible = Math.max(gameState.currentBet + gameState.minRaise, BIG_BLIND);
                            setRaiseAmount(Math.min(user.chips + user.currentBet, minRaisePossible));
                            setShowBetSlider(true);
                            playSnd(playChipsSound);
                          }}
                          className="py-3 px-4 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-500 hover:to-amber-400 text-slate-950 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center gap-0.5 shadow-sm border-2 border-white active:scale-95"
                          id="action-raise-btn"
                        >
                          <span className="text-[9px] text-slate-700/80 uppercase font-bold tracking-wider">
                            {gameState.currentBet === 0 ? 'Bid' : 'Raise'}
                          </span>
                          <span className="text-xs">{gameState.currentBet === 0 ? 'ビッド (賭ける)' : 'レイズ (上乗せ)'}</span>
                        </button>

                        {/* USER STACK INFO */}
                        <div className="py-3 px-4 bg-amber-50 border-2 border-amber-200 rounded-2xl flex flex-col items-center justify-center select-none shadow-xs col-span-2 sm:col-span-1">
                          <span className="text-[9px] text-amber-600 font-black">あなたのチップ🐾</span>
                          <span className="text-sm font-sans font-black text-amber-600 flex items-center gap-0.5">
                            <Coins className="h-4.5 w-4.5 text-amber-500 fill-amber-500/20" />
                            🪙{user.chips}
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* RIGHT SIDEBAR PANEL: Coaching, Rules, Statistics & logs */}
      <div className="w-full lg:w-80 shrink-0 flex flex-col gap-4">
        
        {/* COACHING/ADVICE SUB-CARD */}
        {gameStarted && currentAdvice && (
          <div className="bg-emerald-50/75 border-2 border-emerald-250 rounded-2xl p-4 shadow-[0_4px_12px_rgba(16,185,129,0.04)] flex flex-col gap-3 relative overflow-hidden" id="ai-coach-subpanel">
            <div className="absolute top-0 right-0 bg-emerald-100 text-emerald-800 text-[9px] font-black px-2.5 py-1 rounded-bl-xl border-l-2 border-b-2 border-emerald-200">
              AI_COACH🐾
            </div>

            <div className="flex items-center gap-2 pb-2 border-b-2 border-emerald-200/50">
              <Brain className="h-5 w-5 text-emerald-500 fill-emerald-500/10" />
              <span className="text-xs font-black text-emerald-950">AIアドバイザーの助言🧸</span>
            </div>

            <div className="flex justify-between items-center bg-white p-2.5 rounded-xl border-2 border-emerald-100">
              <div className="flex flex-col">
                <span className="text-[10px] text-emerald-700 font-extrabold">手牌強さ⭐</span>
                <span className="font-sans text-base font-black text-emerald-500">
                  {currentAdvice.strength}%
                </span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[10px] text-emerald-700 font-extrabold">おすすめアクション🎀</span>
                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-lg border-2 shadow-xs ${
                  currentAdvice.recommendation === 'FOLD' ? 'bg-rose-50 border-rose-200 text-rose-600' :
                  currentAdvice.recommendation === 'RAISE' || currentAdvice.recommendation === 'ALL-IN' ? 'bg-amber-50 border-amber-200 text-amber-600 animate-bounce' :
                  'bg-emerald-50 border-emerald-200 text-emerald-600'
                }`}>
                  {currentAdvice.recommendation}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-700 leading-relaxed bg-white p-2.5 rounded-xl text-left border-2 border-emerald-100 font-bold">
              {currentAdvice.reason}
            </p>

            {currentAdvice.outsCount > 0 && (
              <div className="bg-white p-2.5 rounded-xl border-2 border-emerald-100 flex items-center justify-between animate-pulse">
                <span className="text-[10px] text-emerald-850 font-black">ひっくり返す味方（アウツ）:</span>
                <span className="text-2xs font-extrabold text-[#FF5E97] font-sans">
                  {currentAdvice.outsLabel} (+{currentAdvice.outsCount}枚)
                </span>
              </div>
            )}
          </div>
        )}

        {/* PERSISTENT STATISTICS BOARD */}
        <div className="bg-indigo-50/75 border-2 border-indigo-200 rounded-xl p-4 shadow-[0_4px_12px_rgba(99,102,241,0.05)] flex flex-col gap-3.5" id="stats-board-container">
          <div className="flex items-center gap-2 pb-2 border-b-2 border-indigo-200/50">
            <TrendingUp className="h-5 w-5 text-indigo-500 animate-pulse" />
            <span className="text-xs font-black text-indigo-950">みんなとの通算戦績🌸</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="bg-white p-2.5 rounded-xl border-2 border-indigo-100 flex flex-col items-center">
              <span className="text-[10px] text-indigo-700 font-extrabold text-center">対局数🐾</span>
              <span className="font-sans text-xs font-black text-slate-800">{stats.handsPlayed} ハンド</span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border-2 border-indigo-100 flex flex-col items-center">
              <span className="text-[10px] text-indigo-700 font-extrabold text-center">勝ち数/勝率🧸</span>
              <span className="font-sans text-xs font-black text-slate-800">
                {stats.handsWon}勝 ({stats.handsPlayed > 0 ? Math.round((stats.handsWon / stats.handsPlayed) * 100) : 0}%)
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border-2 border-indigo-100 flex flex-col items-center">
              <span className="text-[10px] text-indigo-700 font-extrabold text-center">最大獲得金🪙</span>
              <span className="font-sans text-xs font-black text-amber-600">🪙{stats.biggestPotWon}</span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border-2 border-indigo-100 flex flex-col items-center">
              <span className="text-[10px] text-indigo-700 font-extrabold text-center">最高の手役👑</span>
              <span className="font-sans text-xs font-black text-purple-600 truncate max-w-28">{stats.bestHandReached}</span>
            </div>
          </div>

          <div className="bg-gradient-to-r from-indigo-100 to-indigo-50/40 p-3 rounded-2xl border-2 border-indigo-200 flex items-center justify-between">
            <span className="text-[10px] font-black text-indigo-900">通算純利益（お財布）⭐</span>
            <span className={`font-sans font-black text-sm ${stats.totalProfit >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
              {stats.totalProfit >= 0 ? '+' : ''}{stats.totalProfit}
            </span>
          </div>
        </div>

        {/* LOG CONSOLE */}
        {gameStarted && (
          <div className="bg-purple-50/75 border-2 border-purple-200 rounded-xl p-4 shadow-[0_4px_12px_rgba(147,51,234,0.05)] flex-1 flex flex-col min-h-60 max-h-85" id="log-console-container">
            <div className="flex items-center gap-2 pb-2 border-b-2 border-purple-200/50 shrink-0">
              <FileText className="h-5 w-5 text-[#FF5E97]" />
              <span className="text-xs font-black text-purple-950">実況・履歴ログ🐾</span>
            </div>

            <div 
              ref={logContainerRef}
              className="flex-1 overflow-y-auto pr-1 py-1 flex flex-col gap-1.5 scrollbar-thin text-left font-sans"
            >
              {gameState.gameLog.map((log, idx) => {
                const isSystemRound = log.startsWith('---');
                const isUserAction = log.startsWith('あなた');
                return (
                  <p 
                    key={idx} 
                    className={`text-[10px] leading-relaxed break-words rounded-xl px-2.5 py-1.5 border ${
                      isSystemRound 
                        ? 'bg-emerald-100/65 border-emerald-200 text-emerald-850 font-black border-l-4' 
                        : isUserAction
                        ? 'bg-amber-100/75 border-amber-250 text-slate-800 font-extrabold shadow-sm'
                        : 'bg-white border-purple-100 text-purple-800/80 font-bold'
                    }`}
                  >
                    {log}
                  </p>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* MODAL RULE POPUP: Basic Hand Guideline & explanation */}
      {showRules && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in" id="rules-overlay">
          <div className="bg-white border-3 border-pink-200 rounded-[28px] w-full max-w-md p-6 shadow-2xl relative max-h-[85vh] flex flex-col text-left">
            <button
              onClick={() => setShowRules(false)}
              className="absolute top-4 right-4 p-2 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-500 border border-pink-100 transition active:scale-95 animate-pulse"
              id="close-rules-btn"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-sm font-black text-pink-600 mb-4 flex items-center gap-1.5 border-b-2 border-pink-100 pb-2">
              <BookOpen className="h-5 w-5 text-[#FF5E97]" />
              ミニ手役・おともだちルール🌸
            </h3>

            <div className="flex-1 overflow-y-auto pr-2 flex flex-col gap-3 font-sans text-xs text-slate-650 pb-4 scrollbar-thin">
              <p className="leading-relaxed text-slate-500 font-bold">
                手元のカードとテーブルの中央カード（共通おもちゃ）の中から、合計5枚をえらんでいっちゃん強い手役（ポーカーハンド）を競うよっ💖✨
              </p>

              <div className="flex flex-col gap-2">
                {[
                  { name: '👑 ロイヤルフラッシュ', desc: '同じスーツでお顔カード A, K, Q, J, 10 が勢ぞろい！' },
                  { name: '✨ ストレートフラッシュ', desc: '同じ柄で5パターンの数字がキレイに並んだよ' },
                  { name: '🍀 フォー・オブ・ア・カインド', desc: '同じ数字のお友達が4つ大集合！' },
                  { name: '🎪 フルハウス', desc: 'トリプル同じ数字 ＆ ダブル同じ数字のペアペアコンビ！' },
                  { name: '🌈 フラッシュ', desc: '5つのマークがすてきに全員一致したよ' },
                  { name: '🏃 ストレート', desc: 'マークは別々だけど、5つの数字が並び立て！' },
                  { name: '🌟 スリー・オブ・ア・カインド', desc: '同じ数字がなかよく3枚勢ぞろい✨' },
                  { name: '🍒 ツーペア', desc: 'なかよしなふたりペアが2つできたよ！' },
                  { name: '🍯 ワンペア', desc: 'なかよしペアが1組いるよ🧸' },
                  { name: '🐾 ハイカード', desc: '数字がポツンと単品でいちばん高いものだよっ' },
                ].map((hand, idx) => (
                  <div key={idx} className="p-2.5 bg-pink-50/25 rounded-xl border-2 border-pink-100 flex justify-between items-center text-[11px]">
                    <span className="font-extrabold text-pink-600 shrink-0">{hand.name}</span>
                    <span className="text-[10px] text-slate-500 max-w-[200px] text-right font-semibold">{hand.desc}</span>
                  </div>
                ))}
              </div>

              <div className="p-3 bg-pink-50 border-2 border-pink-150 rounded-2xl text-pink-850 leading-relaxed text-[11px] mt-2 text-left font-bold gap-1 flex flex-col">
                <span className="text-[#FF5E97] font-black">🌟 アクション（みんなの番でのきまり）：</span>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li><strong>チェック：</strong> だれもベットしてないとき、コインを出さずに横流しっ✨</li>
                  <li><strong>コール：</strong> 前のお友達が賭けたお値段にぴたっと合わせるのっ！</li>
                  <li><strong>レイズ：</strong> 強気にベット額をステップあっぷして、ドキドキ勝負！</li>
                  <li><strong>フォールド：</strong> 今回はおやすみ（サッと身を引く）して、また次がんばろ🐾</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
