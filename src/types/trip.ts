export type TravelerId = 'a' | 'b';

export interface TravelerProfile {
  id: TravelerId;
  name: string;
  passportName: string;
  accent: 'indigo' | 'amber';
}

export type AreaTag = '札幌' | '小樽' | '定山溪' | '登别' | '新千岁' | '近郊' | '其他';

export type TimelineItemKind =
  | 'flight'
  | 'spot'
  | 'food'
  | 'stay'
  | 'transit'
  | 'onsen'
  | 'shopping'
  | 'note';

export interface FlightTransfer {
  duration: string;
  airport: string;
  level: 'normal' | 'tight';
  note: string;
}

export interface FlightDetails {
  flightNo: string;
  airline: string;
  depTime: string;
  depTz: string;
  depAirport: string;
  depCode: string;
  depTerminal: string;
  arrTime: string;
  arrTz: string;
  arrAirport: string;
  arrCode: string;
  arrTerminal: string;
  duration: string;
  onTimeRate?: string;
  warning?: string;
  baggageCarryOn: string;
  baggageChecked: string;
  passengers: string[];
  status: string;
  bookingRef?: string;
  seatA?: string;
  seatB?: string;
  gate?: string;
  transferAfter?: FlightTransfer;
}

export interface TimelineItem {
  id: string;
  kind: TimelineItemKind;
  time: string;
  endTime?: string;
  title: string;
  subtitle?: string;
  area?: AreaTag;
  location?: string;
  transitFromPrev?: string;
  notes?: string;
  mapUrl?: string;
  lat?: number;
  lng?: number;
  bookingCode?: string;
  isKeyEvent?: boolean;
  addedBy: TravelerId | 'system';
  wishlistOriginId?: string;
  flight?: FlightDetails;
}

export interface TripDay {
  id: string; // e.g. '2026-12-30'
  dateLabel: string; // '12/30'
  fullDate: string; // '12月30日'
  weekday: string; // '周三'
  dayNumber: number; // 1..6
  tag: string; // '启程' | '大晦日' | '元旦' ...
  isSpecial?: boolean; // New Year's Eve / New Year's Day
  themeTitle: string;
  holidayTip: string;
  sharedNote: string;
  items: TimelineItem[];
}

export type WishlistCategory = '美食' | '雪景' | '温泉' | '体验' | '伴手礼';

export interface WishlistMemo {
  id: string;
  by: TravelerId;
  text: string;
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  title: string;
  jpName?: string;
  area: AreaTag;
  category: WishlistCategory;
  duration?: string;
  holidayNote?: string;
  notes: string;
  mapUrl?: string;
  lat?: number;
  lng?: number;
  addedBy: TravelerId | 'curated';
  votes: TravelerId[];
  memos: WishlistMemo[];
  scheduledDayId?: string;
}

export type ReservationType = 'hotel' | 'dining' | 'transport' | 'ticket';
export type ReservationStatus = 'confirmed' | 'pending' | 'ticketed';

export interface ReservationItem {
  id: string;
  type: ReservationType;
  title: string;
  subtitle?: string;
  dateRange: string;
  timeInfo?: string;
  address?: string;
  confirmationCode?: string;
  status: ReservationStatus;
  mapUrl?: string;
  linkUrl?: string;
  notes?: string;
  addedBy: TravelerId | 'system';
}

export interface ChecklistItem {
  id: string;
  scope: 'shared' | 'personal';
  category: '行前办理' | '冬日防寒' | '随身与电子';
  title: string;
  detail?: string;
  doneShared?: boolean;
  doneBy?: TravelerId[];
  addedBy: TravelerId | 'system';
}

export interface TripState {
  id: string;
  title: string;
  subtitle: string;
  version: number;
  updatedAt: string;
  updatedBy: TravelerId | 'system';
  travelers: Record<TravelerId, TravelerProfile>;
  days: TripDay[];
  wishlist: WishlistItem[];
  reservations: ReservationItem[];
  checklist: ChecklistItem[];
}

export interface SyncConfig {
  mode: 'api' | 'upstash' | 'local';
  upstashUrl?: string;
  upstashToken?: string;
  upstashKey?: string;
}
