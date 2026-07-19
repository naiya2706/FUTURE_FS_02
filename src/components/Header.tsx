import React from 'react';
import { UtensilsCrossed } from 'lucide-react';

export default function Header() {
  return (
    <header className="bg-stone-900 border-b border-amber-800/30 sticky top-0 z-50 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          
          {/* Logo Brand Section */}
          <div className="flex items-center space-x-3 cursor-default">
            <div className="bg-amber-600 text-stone-950 p-2.5 rounded-xl border border-amber-400 shadow-inner flex items-center justify-center">
              <UtensilsCrossed className="h-6 w-6 stroke-[2]" />
            </div>
            <div>
              <span className="block text-2xl font-serif font-bold text-amber-500 tracking-wide">
                DAKSHIN BHAVAN
              </span>
              <span className="block text-xs font-sans text-emerald-500 tracking-widest uppercase font-semibold">
                Owner CRM Portal
              </span>
            </div>
          </div>

        </div>
      </div>
      
      {/* Visual Traditional Trim Border */}
      <div className="h-1 w-full bg-gradient-to-r from-amber-600 via-emerald-600 to-amber-600"></div>
    </header>
  );
}
