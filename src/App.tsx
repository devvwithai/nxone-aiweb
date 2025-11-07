import React from 'react';
import { ImageGenerator } from './components/ImageGenerator';
export function App() {
  return <div className="w-full min-h-screen bg-[#1A1A1A]" style={{
    background: 'radial-gradient(circle at top right, #1f1f1f, #0f0f0f)'
  }}>
      <ImageGenerator />
    </div>;
}