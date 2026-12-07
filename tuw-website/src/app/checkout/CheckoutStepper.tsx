import React from 'react';

type StepState = 'current' | 'done' | 'todo';

function stepTitle(step: 1 | 2 | 3): string {
  if (step === 1) return 'Your cart';
  if (step === 2) return 'Your details';
  return 'Payment';
}

function circleClass(state: StepState): string {
  if (state === 'current') return 'bg-store-action-primary text-white font-semibold shadow-xs';
  if (state === 'done') return 'bg-store-checkout-gold text-store-charcoal font-bold';
  return 'border border-store-secondary-mint/70 text-store-primary-teal font-normal bg-transparent';
}

function labelClass(state: StepState): string {
  return state === 'current'
    ? 'font-bold text-store-action-primary'
    : 'font-normal text-store-text-secondary group-hover:text-store-action-primary';
}

interface StepButtonProps {
  state: StepState;
  label: string;
  marker: string;
  onClick: () => void;
  disabled?: boolean;
}

function StepButton({ state, label, marker, onClick, disabled }: StepButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center cursor-pointer group disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${circleClass(state)}`}>
        {marker}
      </span>
      <span className={`text-xs ml-2 tracking-wide transition-colors ${labelClass(state)}`}>
        {label}
      </span>
    </button>
  );
}

interface CheckoutStepperProps {
  step: 1 | 2 | 3;
  checkoutBlocked: boolean;
  onGoStep1: () => void;
  onGoStep2: () => void;
  onGoStep3: () => void;
}

function stepState(step: 1 | 2 | 3, own: 1 | 2 | 3): StepState {
  if (step === own) return 'current';
  return step > own ? 'done' : 'todo';
}

export default function CheckoutStepper({ step, checkoutBlocked, onGoStep1, onGoStep2, onGoStep3 }: CheckoutStepperProps) {
  const state1 = stepState(step, 1);
  const state2 = stepState(step, 2);
  const state3 = stepState(step, 3);
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
      <div>
        <h1 className="tuw-h1 text-store-charcoal">
          {stepTitle(step)}
        </h1>
      </div>

      <div className="flex items-center self-start sm:self-auto py-1">
        <StepButton state={state1} label="Cart" marker={step > 1 ? '✓' : '1'} onClick={onGoStep1} />
        <span className="w-6 sm:w-10 h-px bg-store-card-border mx-2.5 sm:mx-3.5" />
        <StepButton state={state2} label="Details" marker={step > 2 ? '✓' : '2'} onClick={onGoStep2} disabled={checkoutBlocked} />
        <span className="w-6 sm:w-10 h-px bg-store-card-border mx-2.5 sm:mx-3.5" />
        <StepButton state={state3} label="Payment" marker="3" onClick={onGoStep3} disabled={checkoutBlocked} />
      </div>
    </div>
  );
}
