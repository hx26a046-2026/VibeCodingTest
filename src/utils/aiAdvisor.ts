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
    let outsLabel = '交換不要だよ〜ん✨';

    switch (evalResult.rank) {
      case HandRank.RoyalFlush:
      case HandRank.StraightFlush:
        strength = 100;
        recommendation = 'ALL-IN';
        reason = `ひゃあぁあ！無敵最強の奇跡！【${evalResult.label}】が完成してるよぉっ💖✨ これは絶対に負けない伝説のパワー！すべてのチップを注ぎ込んで（オールイン）、お友達をびっくりさせちゃおうっ！🎉⭐`;
        break;
      case HandRank.FourOfAKind:
      case HandRank.FullHouse:
        strength = 95;
        recommendation = 'RAISE';
        reason = `わぁ〜い！すごいのきちゃった！超ド級の激つよ手役【${evalResult.label}】だよ〜っ👑🎀 カードを交換しないで、やさしく「レイズ」を乗せてチップをいーっぱい引き寄せちゃおうっ🐾☆`;
        break;
      case HandRank.Flush:
        strength = 88;
        recommendation = 'RAISE';
        reason = `きらきらが揃ってとってもキレイ！【${evalResult.label}】が完成したよぉ〜🎨✨ カードはそのままの最高の状態にして、強気なベットで相手をドッキドキにさせちゃおっ💓`;
        break;
      case HandRank.Straight:
        strength = 85;
        recommendation = 'RAISE';
        reason = `階段がピシッと繋がったよーっ！【${evalResult.label}】完成っおめでとうっ🎁🌟 チェンジは無しで、元気よくレイズしてゲームの主導権を握っちゃおうっ！るんるんっ🎵`;
        break;
      case HandRank.ThreeOfAKind:
        strength = 75;
        recommendation = 'RAISE';
        reason = `すごぉい！同じ数字が3枚、【${evalResult.label}】だよぉ〜っっ🔥✨ ペアじゃない残りの2枚をドローでポイッとして、もっとすご〜いフルハウスを狙っちゃお？🐰🎀`;
        outsCount = 2;
        outsLabel = 'イケてない2枚をドローするにゃん🐾';
        break;
      case HandRank.TwoPair:
        strength = 65;
        recommendation = 'CHECK/CALL';
        reason = `ダブルで仲良しペア！【${evalResult.label}】が成立中だよっ✌️🌸 ペアじゃない不要な1枚を新しいカードにチェンジして、フルハウスにパワーアップを狙っちゃおうっ✨`;
        outsCount = 1;
        outsLabel = 'いらない1枚をチェンジしよっ！🎯';
        break;
      case HandRank.OnePair:
        strength = 45;
        recommendation = 'CHECK/CALL';
        reason = `なかよくペアが1組！【${evalResult.label}】だよっ🧸🎀 ペアの2枚を残して、他のいらない3枚をチェンジして、もっと強くて可愛いペア群に変身させちゃおうっ！⭐`;
        outsCount = 3;
        outsLabel = 'イケてない3枚をチェンジしよっ🧸⭐';
        break;
      case HandRank.HighCard:
      default:
        strength = 15;
        recommendation = 'FOLD';
        reason = `はわわっ…！いまはまだ役なしの【ハイカード】さんだよぉ〜っっ💦 カードをたくさん交換して一発大逆転を狙いに行くか、ちょっとお疲れならおとなしく逃げる（フォールド）のも賢いよぉ🥺🎀`;
        outsCount = 5;
        outsLabel = '3〜5枚をばっさり変えちゃお！💫';
        break;
    }

    return { strength, recommendation, reason, outsCount, outsLabel };
  }

  if (holeCards.length !== 2) {
    return {
      strength: 0,
      recommendation: 'FOLD',
      reason: '手札が配られてないみたい…！対局をまっててねぇ🥺🌸',
      outsCount: 0,
      outsLabel: 'なしだよっ',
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
        reason = `きゃああーっ！【[${highVal === 14 ? 'A' : highVal === 13 ? 'K' : highVal === 12 ? 'Q' : highVal === 11 ? 'J' : '10'}] の激つよお姫様ペア】が手札にきちゃった！プリフロップからドカンと元気に「レイズ」してお友達をビックリさせてあげよっ💖⭐`;
      } else {
        strength = 75;
        recommendation = 'RAISE';
        reason = `可愛いポケットペアさんだよっ！🐣🎀 まわりのみんなの様子をじっくり見ながら、ちょっぴり強気にベット（レイズ）を入れていこうにゃん🐾☆`;
      }
    } else {
      // Ace-high or King-high cases
      if (v1 >= 13 && v2 >= 13) {
        strength = 80;
        recommendation = 'RAISE';
        reason = `わぁ、つよつよの絵札コンビさんだぁ！🏰✨ これなら勝率がすごーく期待できるから、自信を持ってゲームへのりのりステップで参加しちゃおうっ🎵`;
      } else if (highVal === 14) {
        if (isSuited || gap <= 2) {
          strength = 70;
          recommendation = 'CHECK/CALL';
          reason = `つよつよのA（エース）さんをお迎え中！ ${isSuited ? 'きらきらフラッシュ' : 'なかよしストレート'}に育つ見込みもあるから、ここは乗っかって（コール）場カード（フロップ）を見に行ってみよぉっ🌱✨`;
        } else {
          strength = 50;
          recommendation = 'CHECK/CALL';
          reason = `A（エース）さんはいるけど、もう1人のパートナーがちょっぴり弱いかもぉ（キッカーのお悩み…💦）。みんながドカンとレイズしてきたら、無理せず逃げる準備もしてね？🥺`;
        }
      } else if (isSuited && gap === 1 && highVal >= 8) {
        strength = 65;
        recommendation = 'CHECK/CALL';
        reason = `なんと！お揃いの柄で連続してるペア（スーテッド・コネクター）だよっ！🌈 フラッシュやストレートに大ばけする予感がぷんぷんするから、少しのコイン（コール）で様子見しよぉ？🎀`;
      } else if (highVal <= 8 && gap >= 4 && !isSuited) {
        strength = 15;
        recommendation = 'FOLD';
        reason = `はわわ、ちょっとイケてない「寂しいバラバラ」カードさんたちだよお…🥺💦 ここから夢を見るのはかなり厳しいから、今日はおとなしくおやすみ（フォールド）して次を待とうねっ💤🎀`;
      } else {
        strength = 40;
        recommendation = 'CHECK/CALL';
        reason = `そこそこ標準的なコンビさんっ🎀 あなたの手順が後半（ポジションがいい）なら、ちょこっとだけコインを出してみんなと一緒に最初の３枚を見にいくのもアリだよぉ〜っ⭐`;
      }
    }

    return { strength, recommendation, reason, outsCount: 0, outsLabel: 'わくわく最初の2枚段階🌱' };
  }

  // Phase 2: Post-flop Advice (With community cards)
  const allCards = [...holeCards, ...communityCards];
  const evalResult = evaluateBest5Of7(allCards);

  let strength = 0;
  let recommendation: 'FOLD' | 'CHECK/CALL' | 'RAISE' | 'ALL-IN' = 'CHECK/CALL';
  let reason = '';
  let outsCount = 0;
  let outsLabel = 'なしだよぉ';

  // Calculate potential outs (extremely simplified heuristic for Flush/Straight Draws)
  // Flush Draw check: count cards of same suit
  const suitCounts: { [key: string]: number } = {};
  for (const c of allCards) {
    suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
  }
  const maxSuitCount = Math.max(...Object.values(suitCounts));
  const isFlushDraw = maxSuitCount === 4 && communityCards.length < 5; // 4 cards of same suit, still turn/river to come

  // Straight Draw check (4 cards in sequence)
  const uniqueVals = Array.from(new Set(allCards.map(c => c.value))).sort((a,b)=>a-b);
  let isStraightDraw = false;
  // Look for 4 consecutive numbers
  for (let i = 0; i <= uniqueVals.length - 4; i++) {
    if (uniqueVals[i+3] - uniqueVals[i] === 3) {
      isStraightDraw = true;
    }
  }

  if (isFlushDraw) {
    outsCount += 9;
    outsLabel = 'あと1枚で夢のフラッシュ🎀';
  }
  if (isStraightDraw) {
    outsCount += 8;
    outsLabel = outsLabel === 'なしだよぉ' ? 'コンプリート間近のストレート連鎖🌱' : outsLabel + ' ＆ ストレートチャンス✨';
  }

  // Map hand ranks to tactical advices
  switch (evalResult.rank) {
    case HandRank.RoyalFlush:
    case HandRank.StraightFlush:
      strength = 100;
      recommendation = 'ALL-IN';
      reason = `不敗のスーパーハピネス降臨っ！【${evalResult.label}】という伝説の役を引いちゃいましたぁあ💖✨ すべてのチップをありったけ注ぎ込んで（オールイン）、場をハッピー色に染めあげちゃおっ！🌸🌟`;
      break;

    case HandRank.FourOfAKind:
    case HandRank.FullHouse:
      strength = 95;
      recommendation = 'RAISE';
      reason = `ひゃあ！お祝いレベルの激レア役【${evalResult.label}】が完成だよぉーっ！🎉 ほぼ勝利はあなたのもので決定！まわりのみんなが驚いて逃げないように、やさしいレイズでチップを集めちゃおっ✨🐾`;
      break;

    case HandRank.Flush:
      strength = 88;
      recommendation = 'RAISE';
      reason = `すごーい！同じスートで揃った美しい【フラッシュ】の完成だよおーっ！🌈✨ 場にペアカードが出てないなら、あなたがトップスター間違いなし！大きめのレイズで強気にリードしようね親愛なる君っ👑`;
      break;

    case HandRank.Straight:
      strength = 85;
      recommendation = 'RAISE';
      reason = `階段ダッシュが大成功！【ストレート】が作れたよぉ！🏃⭐ 他のプレイヤーがフラッシュを持っている気配に注意しつつ、どんどん強きにベットしてコインをかっさらっちゃえ〜っ💖`;
      break;

    case HandRank.ThreeOfAKind:
      strength = 80;
      recommendation = 'RAISE';
      reason = `すごぉい！３人あわせてつよつよの【スリーカード】さんだよっ！👹✨ 隠れたスーパーパワーを秘めてる状態だから、ドカンとレイズをかけて対戦相手にちょっぴりプレッシャーを与えてみよぉっ💥🎀`;
      break;

    case HandRank.TwoPair:
      // Check rank of two pairs
      strength = 70;
      recommendation = 'CHECK/CALL';
      reason = `わぁ〜！ダブルハッピーな【ツーペア】が成立中だよっ！✌️🌟 実戦でかなり頼れる強さだけど、場に同じマークが3枚以上あるとき（フラッシュの警戒っ💦）やストレートの気配があるときは慎重に見守ろうね🥺`;
      break;

    case HandRank.OnePair:
      // Check if top pair (pair value is highest in community cards)
      const communityValues = communityCards.map(c => c.value);
      const maxCommunityValue = Math.max(...communityValues);
      const pairValue = evalResult.tieBreakers[0];

      if (pairValue >= maxCommunityValue) {
        strength = 60;
        recommendation = 'CHECK/CALL';
        reason = `やったぁ！場（テーブル）の中で一番大きい強気の【トップペア】さんだよっ！👑✨ 現状はあなたが一歩リードしてるけど、最後の最後まで油断は禁物！お安めのコールなどで様子見しつつ進もっ🍀`;
      } else {
        strength = 45;
        recommendation = 'CHECK/CALL';
        reason = `おとなしめの【ボトム/ミドルペア】さんだよぉ🧸 場にこれより高い数字がいるから、相手がつよつよなトップペアさんを隠し持ってるかも…💦 チェックや小額コールでドキドキを抑えて慎重についていこぉ？🥺`;
      }
      break;

    case HandRank.HighCard:
    default:
      if (isFlushDraw || isStraightDraw) {
        strength = 50;
        recommendation = 'CHECK/CALL';
        reason = `いまはまだ役なしだけど…未来へのチャンスカード【${outsLabel}】があるよぉお！ワクワクだねっ！✨ お値段が安めにすむなら、喜んでコインを出して（コール）で次のカードをめくらせてもらおっ⭐`;
      } else if (communityCards.length >= 5) {
        strength = 10;
        recommendation = 'FOLD';
        reason = `うぅ、すべての共通カードが出揃っちゃったのに【${evalResult.label}】さん（お役なし💦）だよぉ…🥺 おハッタリ大作戦（ブラフ）で驚かすのもアリだけど、ここは良い子におやすみ（フォールド）して次の可愛い手札を待とうねっ💤💖`;
      } else {
        strength = 25;
        recommendation = 'CHECK/CALL';
        reason = `いまはお役なしのハイカードさんだよぉ🥺 これ以上のチップの無駄遣いはもったいないから、チェック（無料でめくり）を狙って、おまけで進めそうならおまけ進軍しよっ⭐`;
      }
      break;
  }

  return { strength, recommendation, reason, outsCount, outsLabel };
}
