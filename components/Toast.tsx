import React, { useEffect, useState } from 'react';

interface ToastProps {
  message: string | null;
  duration?: number;
  onHide?: () => void;
}

const Toast: React.FC<ToastProps> = ({ message, duration = 3000, onHide }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [shouldBounce, setShouldBounce] = useState(false);

  useEffect(() => {
    if (message) {
      setIsVisible(true);
      setShouldBounce(true);
      // Remove bounce after animation
      setTimeout(() => setShouldBounce(false), 600);
      const timer = setTimeout(() => {
        setIsVisible(false);
        if (onHide) {
          setTimeout(onHide, 300); // Wait for fade out animation
        }
      }, duration);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [message, duration, onHide]);

  if (!message) {
    return null;
  }

  return (
    <div
      className={`fixed bottom-8 right-8 z-50 bg-slate-800 text-white px-6 py-4 rounded-xl shadow-2xl border border-slate-700/30 backdrop-blur-sm transition-all duration-300 ${
        isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-full pointer-events-none'
      } ${shouldBounce ? 'animate-bounce-in' : ''}`}
      style={{
        animation: shouldBounce ? 'bounce-in 0.6s ease-out' : undefined,
      }}
    >
      <div className="flex items-center space-x-3">
        <span className="text-base font-medium">{message}</span>
      </div>
      <style jsx>{`
        @keyframes bounce-in {
          0% { transform: translateX(100%) scale(0.8); }
          50% { transform: translateX(-10px) scale(1.05); }
          70% { transform: translateX(5px) scale(0.95); }
          100% { transform: translateX(0) scale(1); }
        }
      `}</style>
    </div>
  );
};

export default Toast;



