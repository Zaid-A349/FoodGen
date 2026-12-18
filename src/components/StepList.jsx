import React, { useState, useEffect, useMemo } from 'react';
import { Check, Timer, Play, Square, RotateCcw, SkipForward, SkipBack, Volume2, VolumeX } from 'lucide-react';

function playTimerChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880]; // D5 -> A5 gentle chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = ctx.currentTime + idx * 0.16;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.14, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.48);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore audio errors when browser blocks autoplay
  }
}

function formatTimer(totalSeconds) {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function StepList({
  steps,
  ingredients = [],
  activeSwaps = {},
  hoveredIngredientId = null,
  onHoverIngredient
}) {
  const [checkedMap, setCheckedMap] = useState({});
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [timerState, setTimerState] = useState({
    activeIndex: 0,
    completedTick: 0,
    byId: {}
  });

  const ingredientMap = useMemo(() => {
    const map = new Map();
    for (const ing of ingredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [ingredients]);

  const timedSteps = useMemo(
    () => steps.filter((step) => typeof step.timer_seconds === 'number' && step.timer_seconds > 0),
    [steps]
  );

  useEffect(() => {
    setCheckedMap({});
    setTimerState({ activeIndex: 0, completedTick: 0, byId: {} });
  }, [steps]);

  useEffect(() => {
    if (timerState.completedTick > 0 && soundEnabled) {
      playTimerChime();
    }
  }, [timerState.completedTick, soundEnabled]);

  const activeTimedStep = timedSteps[timerState.activeIndex];
  const isActiveRunning = Boolean(activeTimedStep && timerState.byId[activeTimedStep.id]?.running);

  useEffect(() => {
    if (!isActiveRunning || !activeTimedStep) return;

    const interval = setInterval(() => {
      setTimerState((prev) => {
        const currentStep = timedSteps[prev.activeIndex];
        if (!currentStep) return prev;
        const entry = prev.byId[currentStep.id];
        if (!entry || !entry.running || entry.skipped) return prev;

        const nextRemaining = entry.remaining - 1;
        if (nextRemaining <= 0) {
          const hasNext = prev.activeIndex < timedSteps.length - 1;
          return {
            activeIndex: hasNext ? prev.activeIndex + 1 : prev.activeIndex,
            completedTick: prev.completedTick + 1,
            byId: {
              ...prev.byId,
              [currentStep.id]: {
                remaining: 0,
                running: false,
                skipped: false
              }
            }
          };
        }

        return {
          ...prev,
          byId: {
            ...prev.byId,
            [currentStep.id]: {
              ...entry,
              remaining: nextRemaining
            }
          }
        };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isActiveRunning, activeTimedStep, timedSteps]);

  const toggleStep = (id) => {
    setCheckedMap((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const startTimer = (step) => {
    setTimerState((prev) => {
      const existing = prev.byId[step.id];
      const remaining = existing && existing.remaining > 0 ? existing.remaining : step.timer_seconds;
      return {
        ...prev,
        byId: {
          ...prev.byId,
          [step.id]: { remaining, running: true, skipped: false }
        }
      };
    });
  };

  const stopTimer = (step) => {
    setTimerState((prev) => {
      const existing = prev.byId[step.id] || { remaining: step.timer_seconds, running: false, skipped: false };
      return {
        ...prev,
        byId: {
          ...prev.byId,
          [step.id]: { ...existing, running: false }
        }
      };
    });
  };

  const restartTimer = (step) => {
    setTimerState((prev) => ({
      ...prev,
      byId: {
        ...prev.byId,
        [step.id]: { remaining: step.timer_seconds, running: true, skipped: false }
      }
    }));
  };

  const skipTimer = (step) => {
    setTimerState((prev) => {
      const hasNext = prev.activeIndex < timedSteps.length - 1;
      const nextById = {
        ...prev.byId,
        [step.id]: { remaining: step.timer_seconds, running: false, skipped: true }
      };

      if (hasNext) {
        const nextStep = timedSteps[prev.activeIndex + 1];
        const nextEntry = prev.byId[nextStep.id];
        if (nextEntry && (nextEntry.skipped || nextEntry.remaining === 0)) {
          nextById[nextStep.id] = { remaining: nextStep.timer_seconds, running: false, skipped: false };
        }
      }

      return {
        ...prev,
        activeIndex: hasNext ? prev.activeIndex + 1 : prev.activeIndex,
        byId: nextById
      };
    });
  };

  const prevTimer = () => {
    setTimerState((prev) => {
      if (prev.activeIndex <= 0) return prev;

      const currentStep = timedSteps[prev.activeIndex];
      const prevIndex = prev.activeIndex - 1;
      const prevStep = timedSteps[prevIndex];
      const nextById = { ...prev.byId };

      if (currentStep && nextById[currentStep.id]?.running) {
        nextById[currentStep.id] = {
          ...nextById[currentStep.id],
          running: false
        };
      }

      const prevEntry = nextById[prevStep.id];
      if (prevEntry && (prevEntry.skipped || prevEntry.remaining === 0)) {
        nextById[prevStep.id] = {
          remaining: prevStep.timer_seconds,
          running: false,
          skipped: false
        };
      }

      return {
        ...prev,
        activeIndex: prevIndex,
        byId: nextById
      };
    });
  };

  const completedCount = Object.values(checkedMap).filter(Boolean).length;

  return (
    <div className="step-list-section">
      <div className="section-header">
        <h3 className="section-title">Cooking Instructions</h3>
        <div className="section-header-right">
          {timedSteps.length > 0 && (
            <button
              type="button"
              className={`step-timer-icon-btn step-timer-tooltip ${soundEnabled ? 'sound-on' : ''}`}
              onClick={() => setSoundEnabled((prev) => !prev)}
              data-tooltip={soundEnabled ? 'Mute timer chime' : 'Unmute timer chime'}
              aria-label={soundEnabled ? 'Mute timer chime' : 'Unmute timer chime'}
            >
              {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            </button>
          )}
          <span className="checklist-progress">
            {completedCount} / {steps.length} completed
          </span>
        </div>
      </div>

      <ol className="steps-ol">
        {steps.map((step) => {
          const isDone = !!checkedMap[step.id];
          const isCurrentTimedStep = Boolean(activeTimedStep && activeTimedStep.id === step.id);
          const entry = timerState.byId[step.id];
          const remaining = entry ? entry.remaining : step.timer_seconds;
          const isRunning = Boolean(entry?.running);
          const isSkipped = Boolean(entry?.skipped);
          const isTimerFinished = isCurrentTimedStep && !isSkipped && entry && remaining === 0;
          const isTimerModified = isCurrentTimedStep && entry && (remaining !== step.timer_seconds || isRunning || isSkipped);
          const canGoBack = timerState.activeIndex > 0;
          const linkedIngredients = Array.isArray(step.ingredient_ids)
            ? step.ingredient_ids.map((id) => ingredientMap.get(id)).filter(Boolean)
            : [];
          const isStepLinkedHighlighted = Boolean(
            hoveredIngredientId && linkedIngredients.some((ing) => ing.id === hoveredIngredientId)
          );

          return (
            <li
              key={step.id}
              className={`step-item ${isDone ? 'step-done' : ''} ${isCurrentTimedStep ? 'active-timer-step' : ''} ${isStepLinkedHighlighted ? 'linked-highlight' : ''}`}
            >
              <label className="step-label">
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={() => toggleStep(step.id)}
                  className="hidden-checkbox"
                />
                <div className={`step-number-badge ${isDone ? 'done' : ''}`}>
                  {isDone ? <Check size={14} strokeWidth={3} /> : step.step_number}
                </div>
                <div className="step-text-container">
                  <p className={`step-instruction ${isDone ? 'strikethrough' : ''}`}>
                    {step.instruction}
                  </p>
                </div>
              </label>

              {linkedIngredients.length > 0 && (
                <div className="step-ing-pills">
                  {linkedIngredients.map((ing) => {
                    const swappedName = activeSwaps[ing.id];
                    const isSwapped = Boolean(swappedName && swappedName !== ing.name);
                    const isPillHighlighted = hoveredIngredientId === ing.id;
                    return (
                      <span
                        key={ing.id}
                        className={`step-ing-pill ${isSwapped ? 'swapped' : ''} ${isPillHighlighted ? 'highlighted' : ''}`}
                        onMouseEnter={() => onHoverIngredient && onHoverIngredient(ing.id)}
                        onMouseLeave={() => onHoverIngredient && onHoverIngredient(null)}
                      >
                        {swappedName || ing.name}
                      </span>
                    );
                  })}
                </div>
              )}

              {isCurrentTimedStep && (
                <div className="step-timer-row">
                  {canGoBack && (
                    <button
                      type="button"
                      className="step-timer-icon-btn step-timer-tooltip"
                      onClick={prevTimer}
                      data-tooltip="Previous"
                      aria-label="Previous"
                    >
                      <SkipBack size={13} />
                    </button>
                  )}

                  <button
                    type="button"
                    className={`step-timer-btn step-timer-tooltip ${isRunning ? 'running' : ''} ${isTimerFinished ? 'finished' : ''} ${isSkipped ? 'skipped' : ''}`}
                    onClick={() => (isRunning ? stopTimer(step) : startTimer(step))}
                    disabled={isSkipped || isTimerFinished}
                    data-tooltip={isSkipped || isTimerFinished ? undefined : isRunning ? 'Stop' : 'Start'}
                    aria-label={isSkipped ? 'Skipped' : isTimerFinished ? 'Done' : isRunning ? 'Stop' : 'Start'}
                  >
                    <Timer size={14} />
                    <span className="step-timer-display">
                      {isSkipped ? 'Skipped' : isTimerFinished ? 'Done!' : formatTimer(remaining)}
                    </span>
                    {!isSkipped && !isTimerFinished && (
                      isRunning ? <Square size={12} /> : <Play size={12} />
                    )}
                  </button>

                  {isTimerModified && (
                    <button
                      type="button"
                      className="step-timer-icon-btn step-timer-tooltip"
                      onClick={() => restartTimer(step)}
                      data-tooltip="Restart"
                      aria-label="Restart"
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}

                  {!isTimerFinished && !isSkipped && (
                    <button
                      type="button"
                      className="step-timer-icon-btn step-timer-tooltip"
                      onClick={() => skipTimer(step)}
                      data-tooltip="Skip"
                      aria-label="Skip"
                    >
                      <SkipForward size={13} />
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
