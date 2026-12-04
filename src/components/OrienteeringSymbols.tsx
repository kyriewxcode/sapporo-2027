import React from 'react';

interface SymbolProps {
  className?: string;
  inverted?: boolean;
}

/** Minimal 1px Alpine Peak Monogram (zero enclosing box) */
export const HokkaidoMark: React.FC<SymbolProps> = ({
  className = 'h-5 w-5',
  inverted = false,
}) => {
  const stroke = inverted ? '#F6F7F5' : '#171A1D';
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M2.5 18.5L12 5.5L21.5 18.5" stroke={stroke} strokeWidth="1.2" />
      <path d="M12 5.5V18.5" stroke={stroke} strokeWidth="0.85" strokeOpacity="0.4" />
      <circle cx="12" cy="15.5" r="1.8" fill="#B4342B" />
    </svg>
  );
};

/** Whisper-Fine Editorial Flight Trajectory Vector */
export const FlightArcVector: React.FC<{
  duration: string;
  label?: string;
  hazard?: boolean;
}> = ({ duration, label = '国泰直飞', hazard = false }) => {
  const stroke = hazard ? '#B4342B' : '#171A1D';
  return (
    <div className="flex min-w-[92px] flex-col items-center sm:min-w-[196px]">
      <span className="tabular text-[12px] tracking-[0.12em] text-[#4C5459]">{duration}</span>
      <svg
        viewBox="0 0 180 20"
        className="my-2 h-4 w-full max-w-[136px] sm:max-w-[180px]"
        aria-hidden="true"
      >
        <line x1="6" y1="13" x2="174" y2="13" stroke="#DDDFD9" strokeWidth="1" />
        <path
          d="M 6 13 Q 90 2, 174 13"
          fill="none"
          stroke={stroke}
          strokeWidth="1.1"
          strokeDasharray={hazard ? '3 3' : undefined}
        />
        <circle cx="6" cy="13" r="2.2" fill={stroke} />
        <circle cx="174" cy="13" r="2.5" fill="#F6F6F3" stroke={stroke} strokeWidth="1.15" />
      </svg>
      <span className="text-[11px] tracking-[0.12em] text-[#616A70]">{label}</span>
    </div>
  );
};
