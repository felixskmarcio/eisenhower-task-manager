import React from 'react';
import { Matrix } from '../components/Matrix';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@/styles/op-light.css';

const Index = () => {
  return (
    <div className="op-light min-h-screen relative">
      <div className="container mx-auto px-4 relative z-10 w-full max-w-7xl">
        <Matrix />
      </div>
    </div>
  );
};

export default Index;
