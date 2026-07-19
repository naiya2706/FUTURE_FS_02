import React from 'react';
import Header from './components/Header.js';
import AdminPortal from './components/AdminPortal.js';

export default function App() {
  return (
    <div className="min-h-screen bg-stone-50 flex flex-col selection:bg-amber-600 selection:text-white">
      {/* Shared Header Navigation */}
      <Header />

      {/* Main View Router */}
      <main className="flex-grow">
        <div className="animate-fade-in">
          <AdminPortal />
        </div>
      </main>
    </div>
  );
}
