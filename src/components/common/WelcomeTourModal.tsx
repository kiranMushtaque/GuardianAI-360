import React, { useState } from "react";
import { X, ChevronRight, Shield, Bell, Link2, Timer, MapPin } from "lucide-react";
import { useApp } from "../../context/AppState";

export const WelcomeTourModal: React.FC = () => {
  const { isWelcomeTourOpen, setIsWelcomeTourOpen, updateProfile, userProfile } = useApp();
  const [currentSlide, setCurrentSlide] = useState(0);

  const slides = [
    {
      icon: <Shield className="w-16 h-16 text-accent" />,
      title: "Welcome to GuardianAI 360",
      description: "Your comprehensive personal safety and emergency response companion, built for peace of mind."
    },
    {
      icon: <Bell className="w-16 h-16 text-rose-400" />,
      title: "The SOS Button",
      description: "Hold the SOS button for 3 seconds to immediately alert your linked guardians and trigger emergency response."
    },
    {
      icon: <Link2 className="w-16 h-16 text-emerald-400" />,
      title: "Pairing Code",
      description: "Link a guardian or child using your unique pairing code to share location, status, and alerts securely."
    },
    {
      icon: <Timer className="w-16 h-16 text-amber-400" />,
      title: "Check-In Timer",
      description: "Set a dead-man's switch for high-risk situations. If you don't check in on time, guardians are automatically notified."
    },
    {
      icon: <MapPin className="w-16 h-16 text-sky-400" />,
      title: "Safe Zones",
      description: "Define geofenced areas to receive automatic notifications when family members enter or leave home, school, or work."
    }
  ];

  const handleFinish = () => {
    updateProfile({ hasSeenWelcomeTour: true });
    setIsWelcomeTourOpen(false);
  };

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      handleFinish();
    }
  };

  if (!isWelcomeTourOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-lg animate-in fade-in">
      <div className="relative w-full max-w-lg bg-surface border border-default rounded-3xl shadow-2xl p-8 text-primary flex flex-col items-center text-center">
        
        <button
          onClick={handleFinish}
          className="absolute top-4 right-4 p-2 text-muted hover:text-primary transition"
        >
          Skip
        </button>

        <div className="mb-8">{slides[currentSlide].icon}</div>
        <h2 className="text-2xl font-bold mb-4">{slides[currentSlide].title}</h2>
        <p className="text-muted mb-8">{slides[currentSlide].description}</p>

        <div className="flex w-full items-center justify-between">
            <div className="flex gap-2">
                {slides.map((_, i) => (
                    <div key={i} className={`h-2 w-2 rounded-full ${i === currentSlide ? 'bg-accent' : 'bg-border'}`}></div>
                ))}
            </div>
            <button
                onClick={handleNext}
                className="flex items-center gap-2 px-6 py-3 bg-accent hover:bg-accent-hover text-on-accent rounded-xl font-bold transition"
            >
                {currentSlide === slides.length - 1 ? "Get Started" : "Next"}
                <ChevronRight className="w-4 h-4" />
            </button>
        </div>
      </div>
    </div>
  );
};
