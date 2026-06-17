import GameBoard from './components/GameBoard';

export default function App() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFF0F5] via-[#FFFDF9] to-[#F1F9FF] text-slate-800 flex flex-col justify-start items-center p-3 md:p-6 overflow-x-hidden relative" id="app-root-container">
      {/* Decorative bouncy pop shapes behind */}
      <div className="absolute -top-24 -left-20 w-80 h-80 rounded-full bg-pink-200/45 blur-2xl pointer-events-none" />
      <div className="absolute top-[40%] -right-20 w-96 h-96 rounded-full bg-yellow-100/60 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-10 left-[15%] w-80 h-80 rounded-full bg-purple-100/50 blur-2xl pointer-events-none" />
      
      {/* Main Container */}
      <main className="w-full relative z-10 flex flex-col items-center">
        <GameBoard />
      </main>

      {/* Footer copyright */}
      <footer className="mt-8 mb-4 text-center text-3xs text-slate-400 tracking-wider font-sans select-none relative z-10" id="app-branding-footer">
        ✨ 5-CARD DRAW POKER HEROES • DESIGNED FOR FUN & PLAYFUL CHUMS ✨
      </footer>
    </div>
  );
}

