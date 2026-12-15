import { createContext, useContext, type ReactNode } from "react";
interface ReportScope {
  period: string;
  scope: string;
  comparison: string;
}
const Context = createContext<ReportScope | null>(null);
export const ReportProvider = Context.Provider;
export const useReportScope = () => useContext(Context);
export function ReportCaption({ children }: { children?: ReactNode }) {
  const report = useReportScope();
  return report ? (
    <p className="report-caption">
      {children || `Период: ${report.period}`}
      {report.scope && <span> · {report.scope}</span>}
    </p>
  ) : null;
}
