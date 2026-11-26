import { AppView } from "../types/exam";

interface TopBarProps {
  currentView: AppView;
  hasActiveExam: boolean;
  historyCount: number;
  onNavigate: (view: AppView) => void;
  onPrimaryAction: () => void;
}

export function TopBar({
  currentView,
  hasActiveExam,
  historyCount,
  onNavigate,
  onPrimaryAction,
}: TopBarProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: "home", label: "Beranda" },
    { id: "admin", label: "Admin Guru" },
    {
      id: "history",
      label: historyCount > 0 ? `Riwayat (${historyCount})` : "Riwayat",
    },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-13 sm:h-15 flex items-center justify-between gap-3 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="text-base sm:text-xl font-bold tracking-tight bg-gradient-to-r from-blue-700 via-indigo-700 to-teal-600 bg-clip-text text-transparent whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded-sm py-2"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Ruang Asari
        </button>

        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-3.5 sm:gap-6 text-xs sm:text-sm font-medium text-slate-600 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2.5 sm:py-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded-sm ${
                  isActive
                    ? "text-indigo-700 font-semibold"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 sm:-bottom-[15px] h-0.5 bg-gradient-to-r from-blue-600 to-teal-500 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden sm:flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {hasActiveExam ? "Lanjutkan Ujian" : "Mulai Ujian"}
          </button>
        </div>
      </div>
    </header>
  );
}
