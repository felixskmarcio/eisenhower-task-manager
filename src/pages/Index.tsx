import React from 'react';
import { Matrix } from '../components/Matrix';
import { Clock, CheckCircle2, LayoutGrid } from 'lucide-react';
import { motion } from 'framer-motion';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@/styles/op-light.css';

const Index = () => {
  return (
    <div className="op-light min-h-screen relative">
      <div className="container mx-auto px-4 relative z-10 w-full max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="mb-8 md:mb-12 text-center pt-4 md:pt-8"
        >
          <div className="inline-flex items-center justify-center -space-x-4 mb-6">
            <div className="w-12 h-12 md:w-16 md:h-16 rounded-full flex items-center justify-center bg-white border border-[#e5e7eb] hover:border-[#4f46e5]/40 transition-colors z-20 shadow-sm">
              <Clock className="w-6 h-6 md:w-8 md:h-8 text-[#4f46e5]" />
            </div>
            <div className="w-12 h-12 md:w-16 md:h-16 rounded-full flex items-center justify-center bg-white border border-[#e5e7eb] hover:border-[#4f46e5]/40 transition-colors z-10 transform -rotate-6 shadow-sm">
              <LayoutGrid className="w-6 h-6 md:w-8 md:h-8 text-[#4f46e5]" />
            </div>
            <div className="w-12 h-12 md:w-16 md:h-16 rounded-full flex items-center justify-center bg-white border border-[#e5e7eb] hover:border-[#4f46e5]/40 transition-colors z-0 transform rotate-6 shadow-sm">
              <CheckCircle2 className="w-6 h-6 md:w-8 md:h-8 text-[#4f46e5]" />
            </div>
          </div>

          <motion.h1
            className="text-3xl md:text-5xl font-normal text-[#0f172a] tracking-[-0.022em] mb-2"
            initial={{ letterSpacing: "-0.05em" }}
            animate={{ letterSpacing: "-0.022em" }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          >
            Prioridades claras, <span className="text-[#4f46e5]">foco de águia</span>
          </motion.h1>

          <motion.p
            className="text-[#556478] text-sm md:text-base max-w-lg mx-auto mt-4 px-4 leading-relaxed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.8 }}
          >
            Classifique cada tarefa por urgência e importância, decida o que fazer agora e execute com foco.
          </motion.p>
        </motion.div>

        <Matrix />
      </div>
    </div>
  );
};

export default Index;
