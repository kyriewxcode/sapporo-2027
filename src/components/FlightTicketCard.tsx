import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  X,
} from 'lucide-react';
import type { FlightDetails, TravelerId, TravelerProfile } from '../types/trip';
import { FlightArcVector } from './OrienteeringSymbols';

interface FlightTicketCardProps {
  flight: FlightDetails;
  notes?: string;
  travelers: Record<TravelerId, TravelerProfile>;
  onUpdateFlightMeta?: (patch: Partial<FlightDetails>) => void;
  compact?: boolean;
  legLabel?: string;
  headerRight?: React.ReactNode;
}

export const FlightTicketCard: React.FC<FlightTicketCardProps> = ({
  flight,
  notes,
  travelers,
  onUpdateFlightMeta,
  compact = false,
  legLabel,
  headerRight,
}) => {
  const [editing, setEditing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showTransferNote, setShowTransferNote] = useState(
    flight.transferAfter?.level === 'tight',
  );
  const [copiedRef, setCopiedRef] = useState(false);
  const [bookingRef, setBookingRef] = useState(flight.bookingRef || '');
  const [seatA, setSeatA] = useState(flight.seatA || '');
  const [seatB, setSeatB] = useState(flight.seatB || '');
  const [gate, setGate] = useState(flight.gate || '');

  useEffect(() => {
    setBookingRef(flight.bookingRef || '');
    setSeatA(flight.seatA || '');
    setSeatB(flight.seatB || '');
    setGate(flight.gate || '');
  }, [flight.bookingRef, flight.seatA, flight.seatB, flight.gate]);

  const isLowOnTime =
    flight.onTimeRate && parseInt(flight.onTimeRate.replace('%', ''), 10) < 60;

  const hasSavedMeta = Boolean(flight.bookingRef || flight.seatA || flight.seatB || flight.gate);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateFlightMeta?.({
      bookingRef: bookingRef.trim(),
      seatA: seatA.trim(),
      seatB: seatB.trim(),
      gate: gate.trim(),
    });
    setEditing(false);
  };

  return (
    <div>
      {/* Crisp Snow-White Boarding Pass Card on Limestone Canvas */}
      <article className="overflow-hidden rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,26,29,0.04)]">
        {/* Layer 1: Clean Compact Header Strip */}
        <div
          className={`flex items-center justify-between gap-2 border-b border-[#ECEEE9] bg-[#F7F8F5] ${
            compact ? 'px-3.5 py-2' : 'px-4 py-2.5 sm:px-6'
          }`}
        >
          <div className="flex min-w-0 items-baseline gap-2.5">
            {legLabel && (
              <span className="font-numeral text-[15px] leading-none text-[#525A60]">
                {legLabel}
              </span>
            )}
            <span className="font-numeral text-[20px] leading-none font-normal tracking-[0.05em] text-[#171A1D]">
              {flight.flightNo}
            </span>
            <span className="truncate text-[12px] tracking-[0.06em] text-[#616A70]">
              {flight.airline}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {flight.onTimeRate && (
              <span
                className={`tabular inline-flex items-center gap-1 text-[11.5px] tracking-[0.04em] ${
                  isLowOnTime ? 'font-medium text-[#B4342B]' : 'text-[#2B5C4D]'
                }`}
              >
                {isLowOnTime && <AlertTriangle className="h-3 w-3" />}
                准点 {flight.onTimeRate}
              </span>
            )}
            {headerRight}
          </div>
        </div>

        {/* Layer 2: Uncluttered Route Stage */}
        <div className={compact ? 'px-3.5 py-3.5' : 'px-4 py-4 sm:px-6 sm:py-5'}>
          <div
            className={`grid grid-cols-[1fr_auto_1fr] items-center ${
              compact ? 'gap-2.5' : 'gap-3 sm:gap-6'
            }`}
          >
            {/* Departure */}
            <div className="min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                <span
                  className={`font-numeral leading-none font-normal tracking-[-0.03em] text-[#171A1D] ${
                    compact ? 'text-[30px]' : 'text-[34px] sm:text-[48px]'
                  }`}
                >
                  {flight.depTime}
                </span>
                <span className="tabular mt-1 text-[11.5px] font-medium tracking-[0.14em] text-[#2B5972] sm:mt-0 sm:text-[12px]">
                  {flight.depCode}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1 text-[12px] leading-snug text-[#4C5459] sm:text-[12.5px]">
                <span className="whitespace-nowrap">{flight.depAirport}</span>
                <span className="whitespace-nowrap text-[#616A70]">{flight.depTerminal}</span>
              </div>
            </div>

            {/* Trajectory */}
            <FlightArcVector
              duration={flight.duration}
              label="直飞"
              hazard={Boolean(isLowOnTime)}
            />

            {/* Arrival */}
            <div className="min-w-0 text-right">
              <div className="flex flex-col items-end sm:flex-row-reverse sm:items-baseline sm:justify-start sm:gap-2">
                <span
                  className={`font-numeral leading-none font-normal tracking-[-0.03em] text-[#171A1D] ${
                    compact ? 'text-[30px]' : 'text-[34px] sm:text-[48px]'
                  }`}
                >
                  {flight.arrTime}
                </span>
                <span className="tabular mt-1 text-[11.5px] font-medium tracking-[0.14em] text-[#2B5C4D] sm:mt-0 sm:text-[12px]">
                  {flight.arrCode}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline justify-end gap-x-1 text-[12px] leading-snug text-[#4C5459] sm:text-[12.5px]">
                <span className="whitespace-nowrap">{flight.arrAirport}</span>
                <span className="whitespace-nowrap text-[#616A70]">{flight.arrTerminal}</span>
              </div>
            </div>
          </div>

          {/* Only critical hazard warnings show prominently; ordinary notes stay tucked in Details */}
          {flight.warning && (
            <div className="mt-3.5 flex items-start gap-2 rounded-[8px] border border-[#E7CFCB] bg-[#FCF4F2] px-3 py-2 text-[12px] leading-[1.6] text-[#9E2B23]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B4342B]" />
              <span>{flight.warning}</span>
            </div>
          )}

          {/* Saved Booking Ref (one-tap copy) & Seats — compact horizontal strip */}
          {hasSavedMeta && !editing && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[8px] bg-[#F7F8F5] px-3.5 py-2 text-[12px]">
              {flight.bookingRef && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(flight.bookingRef!);
                      setCopiedRef(true);
                      window.setTimeout(() => setCopiedRef(false), 1800);
                    } catch {
                      // ignore clipboard fallback
                    }
                  }}
                  title="点击一键复制预订码"
                  className="inline-flex min-h-[34px] items-baseline gap-2 text-left active:opacity-70"
                >
                  <span className="text-[#616A70]">预订码</span>
                  <span className="font-numeral text-[17px] tracking-[0.06em] text-[#171A1D]">
                    {flight.bookingRef}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#2B5972]">
                    {copiedRef ? (
                      <>
                        <Check className="h-3 w-3 text-[#2B5C4D]" />
                        已复制
                      </>
                    ) : (
                      <Copy className="h-3 w-3 opacity-75" />
                    )}
                  </span>
                </button>
              )}
              {flight.seatA && (
                <span className="inline-flex items-baseline gap-1.5">
                  <span className="text-[#616A70]">{travelers.a.name}</span>
                  <span className="font-numeral text-[16px] text-[#2B5972]">{flight.seatA}</span>
                </span>
              )}
              {flight.seatB && (
                <span className="inline-flex items-baseline gap-1.5">
                  <span className="text-[#616A70]">{travelers.b.name}</span>
                  <span className="font-numeral text-[16px] text-[#2B5C4D]">{flight.seatB}</span>
                </span>
              )}
              {flight.gate && (
                <span className="inline-flex items-baseline gap-1.5">
                  <span className="text-[#616A70]">登机口</span>
                  <span className="font-numeral text-[16px] text-[#171A1D]">{flight.gate}</span>
                </span>
              )}
            </div>
          )}

          {/* Expandable Details Panel (Baggage, Passengers, Timezones, Operational Notes) */}
          {showDetails && !editing && (
            <div className="mt-4 space-y-2 border-t border-[#ECEEE9] pt-3.5 text-[12.5px] leading-[1.7] text-[#4C5459]">
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  行李：{flight.baggageCarryOn} ·{' '}
                  <span className="text-[#171A1D]">{flight.baggageChecked}</span>
                </span>
                <span className="text-[#616A70]">{flight.status}</span>
              </div>
              <div className="tabular text-[12px] text-[#616A70]">
                乘机人：{flight.passengers.join(' / ')} · {flight.depTz} → {flight.arrTz}
              </div>
              {notes && !compact && <p className="pt-0.5 text-[#4C5459]">{notes}</p>}
            </div>
          )}

          {/* Inline Seat / PNR Editor */}
          {editing && (
            <form
              onSubmit={handleSave}
              className="mt-4 grid grid-cols-2 gap-4 border-t border-[#ECEEE9] pt-4 sm:grid-cols-4"
            >
              <div>
                <label className="block text-[11px] tracking-[0.06em] text-[#616A70]">
                  预订码 PNR
                </label>
                <input
                  type="text"
                  value={bookingRef}
                  onChange={(e) => setBookingRef(e.target.value.toUpperCase())}
                  placeholder="如 6K9P2L"
                  className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11px] tracking-[0.06em] text-[#2B5972]">
                  {travelers.a.name} 座位
                </label>
                <input
                  type="text"
                  value={seatA}
                  onChange={(e) => setSeatA(e.target.value.toUpperCase())}
                  placeholder="如 42A"
                  className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11px] tracking-[0.06em] text-[#2B5C4D]">
                  {travelers.b.name} 座位
                </label>
                <input
                  type="text"
                  value={seatB}
                  onChange={(e) => setSeatB(e.target.value.toUpperCase())}
                  placeholder="如 42B"
                  className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11px] tracking-[0.06em] text-[#616A70]">登机口</label>
                <input
                  type="text"
                  value={gate}
                  onChange={(e) => setGate(e.target.value.toUpperCase())}
                  placeholder="如 Gate 34"
                  className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
                />
              </div>
              <div className="col-span-2 flex items-center justify-end gap-5 pt-1 sm:col-span-4">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex min-h-[36px] items-center gap-1 text-[12px] text-[#616A70] hover:text-[#171A1D]"
                >
                  <X className="h-3.5 w-3.5" />
                  取消
                </button>
                <button
                  type="submit"
                  className="btn-ink inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] px-4 py-1.5 text-[12px] tracking-[0.08em]"
                >
                  <Check className="h-3.5 w-3.5" />
                  保存
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Layer 3: Compact Boarding-Pass Stub Footer */}
        {!editing && (
          <div className="flex items-center justify-between border-t border-dashed border-[#E2E5DE] bg-[#FAFBF8] px-4 py-1.5 text-[12px] sm:px-6">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              aria-expanded={showDetails}
              className="inline-flex min-h-[36px] items-center gap-1 text-[#525A60] hover:text-[#171A1D]"
            >
              <span>{showDetails ? '收起详情' : '行李与详情'}</span>
              {showDetails ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {onUpdateFlightMeta && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex min-h-[36px] items-center font-medium text-[#171A1D] hover:text-[#2B5972]"
              >
                {hasSavedMeta ? '修改选座 / 预订码' : '填写选座 / 预订码'}
              </button>
            )}
          </div>
        )}
      </article>

      {/* Distinct External Layover Connector on Limestone Canvas (clearly separates Leg 1 → Leg 2) */}
      {flight.transferAfter && (
        <div className="flex flex-col items-center pt-1.5 pb-0.5">
          <div className="h-3 w-px bg-[#C7CBC2]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setShowTransferNote((v) => !v)}
            aria-expanded={showTransferNote}
            className={`inline-flex min-h-[34px] items-center gap-2 rounded-full border px-3.5 py-1 text-[12px] transition-colors ${
              flight.transferAfter.level === 'tight'
                ? 'border-[#DFBAB6] bg-[#FCF4F2] font-medium text-[#9E2B23]'
                : 'border-[#D4D7CE] bg-[#F6F7F3] text-[#4C5459] hover:border-[#B5BAB0]'
            }`}
          >
            {flight.transferAfter.level === 'tight' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B4342B]" />
            ) : (
              <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-[#2B5972]" />
            )}
            <span>
              {flight.transferAfter.airport} 转机 · {flight.transferAfter.duration}
            </span>
            {flight.transferAfter.level === 'tight' && (
              <span className="text-[11px] font-semibold text-[#B4342B]">紧凑</span>
            )}
            {showTransferNote ? (
              <ChevronUp className="h-3 w-3 opacity-60" />
            ) : (
              <ChevronDown className="h-3 w-3 opacity-60" />
            )}
          </button>
          {showTransferNote && (
            <p
              className={`mt-2 max-w-[340px] px-3 text-center text-[12px] leading-[1.6] ${
                flight.transferAfter.level === 'tight' ? 'text-[#9E2B23]' : 'text-[#525A60]'
              }`}
            >
              {flight.transferAfter.note}
            </p>
          )}
          <div className="h-3 w-px bg-[#C7CBC2]" aria-hidden="true" />
        </div>
      )}
    </div>
  );
};
