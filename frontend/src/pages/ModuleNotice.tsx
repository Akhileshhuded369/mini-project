import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface ModuleNoticeProps {
  title: string;
  description: string;
}

export const ModuleNotice: React.FC<ModuleNoticeProps> = ({ title, description }) => {
  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-8 max-w-5xl mx-auto">
      <div className="glass-panel rounded-2xl p-8">
        <h1 className="font-display text-3xl font-bold text-gradient-aqua mb-3">{title}</h1>
        <p className="text-slate-300 text-sm mb-6">{description}</p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-aqua/15 border border-aqua/30 text-aqua text-sm font-medium hover:bg-aqua/25"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to 3D Home
        </Link>
      </div>
    </div>
  );
};

