import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { X, ArrowRight, ArrowLeft, Bot, Wrench, Settings, Rocket } from "lucide-react";

const TOUR_STORAGE_KEY = "openclaw-onboarding-complete";

interface TourStep {
  title: string;
  description: string;
  icon: typeof Bot;
  targetSelector?: string;
  position?: "center" | "below" | "above";
}

const TOUR_STEPS: TourStep[] = [
  {
    title: "Welcome to ClawIDE",
    description: "Your command center for deploying autonomous AI agents. Let us show you around in under a minute.",
    icon: Bot,
    position: "center",
  },
  {
    title: "Create Your First Agent",
    description: "Click \"Deploy Agent\" to launch the creation wizard. Choose from templates or build a custom agent from scratch.",
    icon: Wrench,
    targetSelector: '[data-testid="button-create-agent"], [data-testid="button-create-first-agent"]',
    position: "below",
  },
  {
    title: "Configure AI & Tools",
    description: "Select your AI model, attach tools like web search or code execution, and set a risk mode that fits your workflow.",
    icon: Settings,
    targetSelector: '[data-testid="card-system-status"]',
    position: "below",
  },
  {
    title: "Deploy & Monitor",
    description: "Once deployed, monitor your agents right here on the dashboard. Track uptime, token usage, and activity in real time.",
    icon: Rocket,
    targetSelector: '[data-testid="card-agent-allocation"]',
    position: "below",
  },
];

function getTargetRect(selector?: string): DOMRect | null {
  if (!selector) return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  return el.getBoundingClientRect();
}

interface OnboardingTourProps {
  show: boolean;
  onComplete: () => void;
}

export function OnboardingTour({ show, onComplete }: OnboardingTourProps) {
  const [step, setStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [visible, setVisible] = useState(false);

  const currentStep = TOUR_STEPS[step];
  const isLastStep = step === TOUR_STEPS.length - 1;
  const isFirstStep = step === 0;
  const StepIcon = currentStep.icon;

  const updateTargetRect = useCallback(() => {
    setTargetRect(getTargetRect(currentStep.targetSelector));
  }, [currentStep.targetSelector]);

  useEffect(() => {
    if (show) {
      const timer = setTimeout(() => setVisible(true), 300);
      return () => clearTimeout(timer);
    }
    setVisible(false);
  }, [show]);

  useEffect(() => {
    if (!visible) return;
    updateTargetRect();
    const handler = () => updateTargetRect();
    window.addEventListener("resize", handler);
    window.addEventListener("scroll", handler, true);
    return () => {
      window.removeEventListener("resize", handler);
      window.removeEventListener("scroll", handler, true);
    };
  }, [visible, step, updateTargetRect]);

  const handleComplete = useCallback(() => {
    localStorage.setItem(TOUR_STORAGE_KEY, "true");
    setVisible(false);
    setTimeout(onComplete, 200);
  }, [onComplete]);

  const handleNext = useCallback(() => {
    if (isLastStep) {
      handleComplete();
    } else {
      setStep((s) => s + 1);
    }
  }, [isLastStep, handleComplete]);

  const handlePrev = useCallback(() => {
    if (!isFirstStep) setStep((s) => s - 1);
  }, [isFirstStep]);

  if (!show || !visible) return null;

  const isCentered = !targetRect || currentStep.position === "center";

  let tooltipStyle: React.CSSProperties = {};
  if (!isCentered && targetRect) {
    const left = targetRect.left + targetRect.width / 2;
    const top = currentStep.position === "above"
      ? targetRect.top - 16
      : targetRect.bottom + 16;
    tooltipStyle = {
      position: "fixed",
      left: `${left}px`,
      top: `${top}px`,
      transform: currentStep.position === "above"
        ? "translate(-50%, -100%)"
        : "translate(-50%, 0)",
    };
  }

  const spotlightPadding = 8;

  return (
    <div
      className="fixed inset-0 z-[9999] transition-opacity duration-300"
      style={{ opacity: visible ? 1 : 0 }}
      data-testid="onboarding-tour-overlay"
    >
      <svg className="absolute inset-0 w-full h-full" style={{ pointerEvents: "none" }}>
        <defs>
          <mask id="tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect && !isCentered && (
              <rect
                x={targetRect.left - spotlightPadding}
                y={targetRect.top - spotlightPadding}
                width={targetRect.width + spotlightPadding * 2}
                height={targetRect.height + spotlightPadding * 2}
                rx="12"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0" y="0" width="100%" height="100%" fill="rgba(0,0,0,0.7)"
          mask="url(#tour-spotlight-mask)"
          style={{ pointerEvents: "auto" }}
          onClick={(e) => e.stopPropagation()}
        />
      </svg>

      {targetRect && !isCentered && (
        <div
          className="fixed rounded-xl border-2 border-red-500/40 pointer-events-none animate-border-glow"
          style={{
            left: targetRect.left - spotlightPadding,
            top: targetRect.top - spotlightPadding,
            width: targetRect.width + spotlightPadding * 2,
            height: targetRect.height + spotlightPadding * 2,
            boxShadow: "0 0 30px rgba(220, 38, 38, 0.15)",
          }}
        />
      )}

      <div
        className={`${isCentered ? "fixed inset-0 flex items-center justify-center" : ""}`}
        style={!isCentered ? tooltipStyle : undefined}
      >
        <div
          className="w-[380px] max-w-[90vw] frost-card-static p-6 animate-scale-in"
          style={{ pointerEvents: "auto" }}
          data-testid="onboarding-tour-card"
        >
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center h-10 w-10 rounded-xl bg-red-500/10 border border-red-500/20">
                <StepIcon className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <p className="text-[10px] text-white/25 font-mono uppercase tracking-wider">
                  Step {step + 1} of {TOUR_STEPS.length}
                </p>
                <h3 className="text-sm font-bold text-white/90" data-testid="text-tour-title">
                  {currentStep.title}
                </h3>
              </div>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={handleComplete}
              data-testid="button-skip-tour"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <p className="text-xs text-white/50 leading-relaxed mb-5" data-testid="text-tour-description">
            {currentStep.description}
          </p>

          <div className="flex items-center gap-2 mb-4">
            {TOUR_STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                  i <= step ? "bg-red-500/60" : "bg-white/[0.06]"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleComplete}
              className="text-[10px] font-mono uppercase tracking-wider text-white/30"
              data-testid="button-skip-tour-text"
            >
              Skip Tour
            </Button>
            <div className="flex items-center gap-2">
              {!isFirstStep && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrev}
                  data-testid="button-tour-prev"
                >
                  <ArrowLeft className="w-3 h-3 mr-1" />
                  Back
                </Button>
              )}
              <Button
                size="sm"
                onClick={handleNext}
                className="bg-red-600/80 text-white border-0 text-xs font-mono uppercase tracking-wider"
                data-testid="button-tour-next"
              >
                {isLastStep ? "Get Started" : "Next"}
                {!isLastStep && <ArrowRight className="w-3 h-3 ml-1" />}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function useOnboardingTour(agentsCount: number | undefined, isLoading: boolean) {
  const [showTour, setShowTour] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    const completed = localStorage.getItem(TOUR_STORAGE_KEY);
    if (completed) return;
    if (agentsCount !== undefined && agentsCount === 0) {
      setShowTour(true);
    }
  }, [agentsCount, isLoading]);

  const completeTour = useCallback(() => {
    setShowTour(false);
    localStorage.setItem(TOUR_STORAGE_KEY, "true");
  }, []);

  return { showTour, completeTour };
}
