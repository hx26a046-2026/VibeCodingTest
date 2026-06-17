import { Card, Suit, HandRank, HandEvaluation } from '../types';
import { evaluateBest5Of7, evaluate5CardHand } from './pokerEvaluator';

export interface ActionAdvice {
  strength: number; // 0 to 100 rating
  recommendation: 'FOLD' | 'CHECK/CALL' | 'RAISE' | 'ALL-IN';
  reason: string;
  outsCount: number;
  outsLabel: string;
}

// Simple heuristic poker hand analyst and coach
export function generatePokerAdvice(
  holeCards: Card[],
  communityCards: Card[]
): ActionAdvice {
  if (holeCards.length === 5) {
    const evalResult = evaluate5CardHand(holeCards);
    let strength = 20;
    let recommendation: 'FOLD' | 'CHECK/CALL' | 'RAISE' | 'ALL-IN' = 'CHECK/CALL';
    let reason = '';
    let outsCount = 0;
    let outsLabel = '交換不要 (完成形)';

    switch (evalResult.rank) {
      case HandRank.RoyalFlush:
      case HandRank.StraightFlush:
        strength = 100;
        recommendation = 'ALL-IN';
        reason = `【${evalResult.label}】が完成しています。勝率は100%。敗北の余地がない最強のプレミアムハンドです。ポットを最大化するため、自信を持って「オールイン」を選択し、勝負を決定づけましょう。`;
        break;
      case HandRank.FourOfAKind:
      case HandRank.FullHouse:
        strength = 95;
        recommendation = 'RAISE';
        reason = `超強豪手役【${evalResult.label}】が成立。ドローチェンジによる変更の必要はありません。「レイズ」で積極的に賭け金を釣り上げ、相手から最大限のチップを引き出す戦略が推奨されます。`;
        break;
      case HandRank.Flush:
        strength = 88;
        recommendation = 'RAISE';
        reason = `同スートが5枚揃った【${evalResult.label}】が完成しています。盤石の強さです。現状を維持したまま、強気なレイズで主導権を握り、勝負を優位に進めてください。`;
        break;
      case HandRank.Straight:
        strength = 85;
        recommendation = 'RAISE';
        reason = `数字が5枚連続した【${evalResult.label}】が完成しました。ドローによる更なる交換は不要です。積極的なレイズを仕掛け、主導権を確保していきましょう。`;
        break;
      case HandRank.ThreeOfAKind:
        strength = 75;
        recommendation = 'RAISE';
        reason = `同じ数字の3つ揃い【${evalResult.label}】です。残る不要な2枚をドローチェンジし、フルハウスやフォーカードへの昇格を狙うのがセオリーです。中程度のレイズで圧力をかけましょう。`;
        outsCount = 2;
        outsLabel = '不要な2枚をドロー';
        break;
      case HandRank.TwoPair:
        strength = 65;
        recommendation = 'CHECK/CALL';
        reason = `堅実な強さを持つ【${evalResult.label}】が成立中。ペアに含まれない1枚をドローチェンジすることで、フルハウスへのステップアップが現実的に期待できます。ここは慎重なチェック/コールで勝負を繋ぎましょう。`;
        outsCount = 1;
        outsLabel = 'キッカー1枚を交換';
        break;
      case HandRank.OnePair:
        strength = 45;
        recommendation = 'CHECK/CALL';
        reason = `現時点では【${evalResult.label}】です。ペア以外の不要な3枚をドローチェンジし、スリーカードやツーペアへの展開変化を狙いましょう。チェック、またはコールで偵察するのが安全です。`;
        outsCount = 3;
        outsLabel = '不要な3枚を交換';
        break;
      case HandRank.HighCard:
      default:
        strength = 15;
        recommendation = 'FOLD';
        reason = `現役のない【ハイカード】状態です。大幅なドローチェンジで一撃必殺を創りに行く手もありますが、無理に突っ込まず状況次第でフォールドし、次のゲームへリソースを温存するのも知的な選択肢です。`;
        outsCount = 5;
        outsLabel = '3〜5枚を大幅交換';
        break;
    }

    return { strength, recommendation, reason, outsCount, outsLabel };
  }

  if (holeCards.length !== 2) {
    return {
      strength: 0,
      recommendation: 'FOLD',
      reason: '手札が未配布です。ゲーム開始を待機してください。',
      outsCount: 0,
      outsLabel: '待機中',
    };
  }

  const v1 = holeCards[0].value;
  const v2 = holeCards[1].value;
  const s1 = holeCards[0].suit;
  const s2 = holeCards[1].suit;

  const isPair = v1 === v2;
  const isSuited = s1 === s2;
  const gap = Math.abs(v1 - v2);
  const highVal = Math.max(v1, v2);

  // Phase 1: Pre-flop Advice (No community cards yet)
  if (communityCards.length === 0) {
    let strength = 30; // base rating
    let reason = '';
    let recommendation: 'FOLD' | 'CHECK/CALL' | 'RAISE' | 'ALL-IN' = 'CHECK/CALL';

    if (isPair) {
      if (highVal >= 10) {
        strength = 90;
        recommendation = 'RAISE';
        reason = `スターティングハンド最高の好機。【${highVal === 14 ? 'A' : highVal === 13 ? 'K' : highVal === 12 ? 'Q' : highVal === 11 ? 'J' : '10'} のハイポケットペア】を保持。プリフロップから大きな「レイズ」を仕掛け、他のレンジの狭いプレイヤー達を脱落させましょう。`;
      } else {
        strength = 75;
        recommendation = 'RAISE';
        reason = `実用的なポケットペアです。コミュニティカードでのセット（スリーカード）化を視野に入れつつ、若干の「レイズ」で参加プレイヤー数を絞る価値があります。`;
      }
    } else {
      // Ace-high or King-high cases
      if (v1 >= 13 && v2 >= 13) {
        strength = 80;
        recommendation = 'RAISE';
        reason = `ハイカード絵札のみの強力なレンジです（AK/AQ/KQなど）。勝算が高いため、ここは自信を持ってレイズを選択し、主導権を確保してコミュニティカードを見に行きます。`;
      } else if (highVal === 14) {
        if (isSuited || gap <= 2) {
          strength = 70;
          recommendation = 'CHECK/CALL';
          reason = `A（エース）高のハンド。スーテッドやストレート連鎖の潜在能力があるため、コールでゲームに留まってフロップ展開を覗きにいくのが賢明です。`;
        } else {
          strength = 50;
          recommendation = 'CHECK/CALL';
          reason = `A（エース）があるものの、キッカーの弱さが懸念材料です。他者の強気なレイズが入るようであれば、無理をせず即フォールドする警戒感を意識しておきましょう。`;
        }
      } else if (isSuited && gap === 1 && highVal >= 8) {
        strength = 65;
        recommendation = 'CHECK/CALL';
        reason = `スーテッド・コネクター（同マークで連続する数字）が手元にあります。ストレートやフラッシュへの大化けが期待できるため、低コスト（コール）で様子を見ましょう。`;
      } else if (highVal <= 8 && gap >= 4 && !isSuited) {
        strength = 15;
        recommendation = 'FOLD';
        reason = `結合力のないローカード＆バラバラ（オフスート・ラグ）です。発展見込みは著しく低いため、ここは早めのリタイア（フォールド）でチップ消費をカットするのが最善です。`;
      } else {
        strength = 40;
        recommendation = 'CHECK/CALL';
        reason = `平均的なミドル・ハンドです。ポジション（アクション順）が後半寄りであれば、少ないコール額でフロップを見に行く価値はあります。`;
      }
    }

    return { strength, recommendation, reason, outsCount: 0, outsLabel: 'プリフロップ (初期手札)' };
  }

  // Phase 2: Post-flop Advice (With community cards)
  const allCards = [...holeCards, ...communityCards];
  const evalResult = evaluateBest5Of7(allCards);

  let strength = 0;
  let recommendation: 'FOLD' | 'CHECK/CALL' | 'RAISE' | 'ALL-IN' = 'CHECK/CALL';
  let reason = '';
  let outsCount = 0;
  let outsLabel = 'なし';

  // Calculate potential outs (extremely simplified heuristic for Flush/Straight Draws)
  const suitCounts: { [key: string]: number } = {};
  for (const c of allCards) {
    suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
  }
  const maxSuitCount = Math.max(...Object.values(suitCounts));
  const isFlushDraw = maxSuitCount === 4 && communityCards.length < 5;

  // Straight Draw check (4 cards in sequence)
  const uniqueVals = Array.from(new Set(allCards.map(c => c.value))).sort((a,b)=>a-b);
  let isStraightDraw = false;
  for (let i = 0; i <= uniqueVals.length - 4; i++) {
    if (uniqueVals[i+3] - uniqueVals[i] === 3) {
      isStraightDraw = true;
    }
  }

  if (isFlushDraw) {
    outsCount += 9;
    outsLabel = 'フラッシュ・ドロー (残り1枚)';
  }
  if (isStraightDraw) {
    outsCount += 8;
    outsLabel = outsLabel === 'なし' ? 'ストレート・ドロー (残り1枚)' : outsLabel + ' & ストレート候補';
  }

  // Map hand ranks to tactical advices
  switch (evalResult.rank) {
    case HandRank.RoyalFlush:
    case HandRank.StraightFlush:
      strength = 100;
      recommendation = 'ALL-IN';
      reason = `不敗にして最高峰の役【${evalResult.label}】を達成しました。相手を完全に圧倒しています。ここでチップを惜しむ理由はありません。「オールイン」で勝負を最高値まで押し上げましょう。`;
      break;

    case HandRank.FourOfAKind:
    case HandRank.FullHouse:
      strength = 95;
      recommendation = 'RAISE';
      reason = `最高クラスのプレミア手役【${evalResult.label}】が完成しました。勝利は盤石です。競り合いから相手がフォールドしない程度に「バリュー・レイズ」を繰り返し、最大の利益を獲得しましょう。`;
      break;

    case HandRank.Flush:
      strength = 88;
      recommendation = 'RAISE';
      reason = `盤石不変の強さ【フラッシュ】が完成。コミュニティカードにペアがなく、フルハウスやフォーカードを警戒する必要がないなら、大きくレイズを仕掛けてポット総額を膨らませていきましょう。`;
      break;

    case HandRank.Straight:
      strength = 85;
      recommendation = 'RAISE';
      reason = `ストレートが成立しました。役抜けは良好です。盤面にフラッシュやフルハウスの懸念が低ければ、迷わず積極ベット（レイズ）で他プレイヤーにプレッシャーを与えましょう。`;
      break;

    case HandRank.ThreeOfAKind:
      strength = 80;
      recommendation = 'RAISE';
      reason = `【スリーカード】が成立。多くのツーペアやワンペアを圧倒できる実力派です。勝機が高いため、攻撃的にレイズを仕掛けてゲームのテンポをこちらのものにします。`;
      break;

    case HandRank.TwoPair:
      strength = 70;
      recommendation = 'CHECK/CALL';
      reason = `【ツーペア】が成立し、実戦的な競争力を確保。ただし、コミュニティカードにフラッシュやストレートのドロー配分が目立つ場合は、深追いせずチェックやコールで冷静に追随するのが安牌です。`;
      break;

    case HandRank.OnePair:
      const communityValues = communityCards.map(c => c.value);
      const maxCommunityValue = Math.max(...communityValues);
      const pairValue = evalResult.tieBreakers[0];

      if (pairValue >= maxCommunityValue) {
        strength = 60;
        recommendation = 'CHECK/CALL';
        reason = `盤面で最も強力とされる【トップペア】を成立しています。優位を維持していますが、後追いで役を捲られるリスクを警戒。少額のコールやチェックで防御ラインを張りつつ、ターン／リバーへと進みます。`;
      } else {
        strength = 45;
        recommendation = 'CHECK/CALL';
        reason = `【ミドル／ボトムペア】に留まっています。上位のトップペアやツーペアにすでに負けているリスクがあります。高額ベットへの対抗は控え、チェックや軽めのコールでリスク低減を図ってください。`;
      }
      break;

    case HandRank.HighCard:
    default:
      if (isFlushDraw || isStraightDraw) {
        strength = 50;
        recommendation = 'CHECK/CALL';
        reason = `現在役なしですが、強力な【${outsLabel}】の可能性を秘めています。次局を開くためのコール額が妥当、あるいはチェックで進めるなら、勝負を継続して大逆転のフラグを見極めてください。`;
      } else if (communityCards.length >= 5) {
        strength = 10;
        recommendation = 'FOLD';
        reason = `完全に全てのコミュニティカードが開いて役なしの【${evalResult.label}】。ブラフで奪い去るという高度なリスク行動は避け、速やかにフォールドして仕切り直すのが勝率管理上懸命な手となります。`;
      } else {
        strength = 25;
        recommendation = 'CHECK/CALL';
        reason = `現在役なし。ポットに無駄なコミットを避け、フリー（チェック）で次のカードが開くことを狙いながらローコストな展開のみを追従してください。`;
      }
      break;
  }

  return { strength, recommendation, reason, outsCount, outsLabel };
}
