import { MessageSquare, X } from 'lucide-react';
import { useState } from 'react';
import { CopilotChatPanel } from './CopilotChatPanel';

export function FloatingCopilot() {
  const [open, setOpen] = useState(false);

  return (
    <div className="no-print fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {open && (
        <div className="mb-3 w-[calc(100vw-2rem)] sm:w-[420px] shadow-2xl rounded-2xl">
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close BIS Copilot"
              className="absolute top-3.5 right-3.5 z-10 w-7 h-7 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <CopilotChatPanel compact />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="px-5 py-3 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm shadow-xl hover:bg-neutral-200 transition-colors inline-flex items-center gap-2.5 cursor-pointer"
      >
        <MessageSquare className="w-4 h-4" />
        <span>BIS Copilot</span>
      </button>
    </div>
  );
}
