import React, { useState } from 'react';
import { CheckCircle2, Coins, Gift, X } from 'lucide-react';
import { DAILY_REWARD_TIERS } from '../data/cars';

interface DailyRewardsModalProps {
  open: boolean;
  canClaim: boolean;
  nextDailyIndex: number;
  dailyStreak: number;
  onClaim: () => number;
  onClose: () => void;
}

export const DailyRewardsModal: React.FC<DailyRewardsModalProps> = ({
  open,
  canClaim,
  nextDailyIndex,
  dailyStreak,
  onClaim,
  onClose,
}) => {
  const [claimedAmount, setClaimedAmount] = useState<number | null>(null);

  if (!open) return null;

  const handleClaim = () => {
    const reward = onClaim();
    if (reward > 0) {
      setClaimedAmount(reward);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 shadow-2xl text-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-wide uppercase">
                Daily Login Rewards
              </h2>
              <p className="text-xs text-slate-400">
                Streak: {dailyStreak} {dailyStreak === 1 ? 'day' : 'days'} · Collect coins to unlock supercars
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily rewards"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {claimedAmount !== null && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm font-semibold text-center">
            +{claimedAmount.toLocaleString()} Coins added to your garage balance!
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {DAILY_REWARD_TIERS.map((tier, idx) => {
            const isPast = idx < nextDailyIndex;
            const isToday = idx === nextDailyIndex;
            const isJackpot = tier.day === 7;
            return (
              <div
                key={tier.day}
                className={`p-3 rounded-xl border flex flex-col justify-between ${
                  isJackpot ? 'col-span-2' : ''
                } ${
                  isToday && canClaim
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : isPast
                    ? 'bg-slate-900/60 border-emerald-500/40 text-slate-400'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{tier.label}</span>
                  {isPast && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                </div>
                <div className="mt-2 flex items-center gap-1.5 font-mono text-base font-bold text-amber-300">
                  <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>+{tier.coins.toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex gap-3">
          {canClaim ? (
            <button
              type="button"
              onClick={handleClaim}
              className="flex-1 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-base font-bold uppercase tracking-wider cursor-pointer"
            >
              Claim +{DAILY_REWARD_TIERS[nextDailyIndex].coins.toLocaleString()} Coins
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
            >
              Already Claimed Today · Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
