import type { DirectionId } from "./catalog";
export type Role = "Хирург" | "Менеджер" | "Ассистент";
export type Tab = "operational" | "finance" | "marketing" | "team";
export type Currency = "RUB" | "AED" | "USD" | "EUR";
export interface Dimensions {
  date: string;
  clinic: string;
  city: string;
  manager: string;
  directionId: DirectionId;
  operationTypeId: string | null;
}
export interface Lead extends Dimensions {
  patientId: string;
  bookedAt: string | null;
  consultedAt: string | null;
  operatedAt: string | null;
  depositAt: string | null;
  lostAt: string | null;
  id: string;
  name: string;
  source: string;
  detail: string;
  ref: string;
  book: boolean;
  consult: boolean;
  oper: boolean;
  deposit: boolean;
  loss: string;
  follow: number;
}
export interface Service extends Dimensions {
  assistant: string;
  patientId: string;
  leadId: string | null;
  origin: "vivi" | "external";
  protocolStartedAt: string | null;
  protocolEndedAt: string | null;
  operationValue?: number;
  assistanceRate?: number;
  id: number;
  kind: "operation" | "consult" | "assist";
  name: string;
  patient: string;
  surgeon: string;
  cur: Currency;
  revenue: number | null;
  costs: number[];
  minutes: number | null;
  planned: number;
  first: number;
  next: number;
  step: number;
  scheme: string;
}
export interface ClinicalCase extends Service {
  caseId: string;
  dissatisfactionDate: string | null;
  complicationResolved: boolean;
  revisionResolved: boolean;
  followUpDates: string[];
  statusHistory: {
    flag: "dissatisfied" | "complication" | "revision";
    action: "opened" | "resolved";
    date: string;
    author: string;
  }[];
  flagDate: string;
  dissatisfied: boolean;
  complication: boolean;
  revision: boolean;
  dissatisfactionResolved: boolean;
  reason: string;
  assistant: string;
  lastContact: string;
  nextVisit: string;
}
export interface Filters {
  from: string;
  to: string;
  clinic: string;
  city: string;
  manager: string;
  directionId: DirectionId | "";
  operationTypeId: string;
}
export interface Adjustment {
  serviceId: number;
  at: string;
  author: string;
  before: { revenue: number | null; costs: number[] };
  after: { revenue: number | null; costs: number[] };
  reason: string;
}
export const reportDate = "2026-12-15";
export const historyStart = "2024-01-01";
export const initialFilters: Filters = {
  from: "2025-12-01",
  to: "2026-11-30",
  clinic: "",
  city: "",
  manager: "",
  directionId: "",
  operationTypeId: "",
};
export const channels = [
  "Instagram",
  "TikTok",
  "Google",
  "Сайт",
  "Рекомендации",
  "Клиника",
  "Блогер",
  "Мероприятие",
  "Другое",
  "Не указан",
];
export const categories = [
  "Аренда операционной",
  "Импланты",
  "Компрессионное бельё",
  "Расходные материалы",
  "Медикаменты",
  "Оплата команды",
  "Маркетинг",
  "Брендированная упаковка и папки",
  "Прочее",
];
