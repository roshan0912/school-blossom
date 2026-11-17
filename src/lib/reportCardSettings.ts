export type ReportExamKey = "ut1" | "halfYearly" | "ut2" | "annual";
export type ReportDisplayMode = "marks" | "grades" | "both";
export type ReportPrintStyle = "forest" | "royal" | "monochrome";

export interface ReportAssessmentColumn {
  id: string;
  label: string;
  examKey?: ReportExamKey;
  maxMarks: number;
  displayMode?: ReportDisplayMode;
}

export interface ReportCardSettings {
  exams: ReportExamKey[];
  columns: ReportAssessmentColumn[];
  displayMode: ReportDisplayMode;
  printStyle: ReportPrintStyle;
  remarks?: string;
}

export const REPORT_EXAM_OPTIONS: { key: ReportExamKey; label: string }[] = [
  { key: "ut1", label: "1st Unit Test" },
  { key: "halfYearly", label: "Half Yearly" },
  { key: "ut2", label: "2nd Unit Test" },
  { key: "annual", label: "Annual Exam" },
];

export const DEFAULT_REPORT_CARD_SETTINGS: ReportCardSettings = {
  exams: REPORT_EXAM_OPTIONS.map(({ key }) => key),
  columns: REPORT_EXAM_OPTIONS.map(({ key, label }) => ({
    id: key,
    label,
    examKey: key,
    maxMarks: key === "ut1" || key === "ut2" ? 50 : 100,
  })),
  displayMode: "both",
  printStyle: "forest",
};

export const isPrePrimaryClass = (name?: string | null) =>
  !!name && /play\s*group|playgroup|nursery|pre[- ]?nursery|pg\b/i.test(name);

export function resolveReportCardSettings(
  className: string | null | undefined,
  settings?: Partial<ReportCardSettings> | null,
): ReportCardSettings {
  const validKeys = new Set(REPORT_EXAM_OPTIONS.map(({ key }) => key));
  const examOrder = REPORT_EXAM_OPTIONS.map(({ key }) => key);

  // Determine base columns
  let baseColumns: ReportAssessmentColumn[];
  if (Array.isArray(settings?.columns) && settings.columns.length > 0) {
    baseColumns = settings.columns;
  } else {
    baseColumns = DEFAULT_REPORT_CARD_SETTINGS.columns;
  }

  // If settings specifies exams, sync the exam columns with settings.exams
  if (Array.isArray(settings?.exams)) {
    const requestedExams = new Set(settings.exams.filter((k) => validKeys.has(k)));
    // If requestedExams is not empty, filter baseColumns
    if (requestedExams.size > 0) {
      baseColumns = baseColumns.filter((column) => !column.examKey || requestedExams.has(column.examKey));
      // Ensure all requested exams are present in baseColumns
      for (const examKey of settings.exams) {
        if (validKeys.has(examKey) && !baseColumns.some((c) => c.examKey === examKey)) {
          const fallback = DEFAULT_REPORT_CARD_SETTINGS.columns.find((c) => c.examKey === examKey);
          if (fallback) baseColumns.push(fallback);
        }
      }
    }
  }

  // Sort columns: exam columns in standard examOrder, followed by custom columns
  baseColumns.sort((a, b) => {
    const aIdx = a.examKey ? examOrder.indexOf(a.examKey) : 999;
    const bIdx = b.examKey ? examOrder.indexOf(b.examKey) : 999;
    return aIdx - bIdx;
  });

  const seenIds = new Set<string>();
  const columns = baseColumns.flatMap((column) => {
    if (!column || typeof column.id !== "string" || !column.id.trim() || seenIds.has(column.id)) return [];
    if (column.examKey && !validKeys.has(column.examKey)) return [];
    seenIds.add(column.id);
    const fallback = DEFAULT_REPORT_CARD_SETTINGS.columns.find(({ id }) => id === column.examKey);
    const columnMode = column.displayMode === "marks" || column.displayMode === "grades" || column.displayMode === "both"
      ? column.displayMode
      : undefined;
    return [{
      id: column.id,
      label: typeof column.label === "string" && column.label.trim() ? column.label.trim() : fallback?.label || "Assessment",
      ...(column.examKey ? { examKey: column.examKey } : {}),
      maxMarks: Number.isFinite(Number(column.maxMarks)) && Number(column.maxMarks) > 0
        ? Number(column.maxMarks)
        : fallback?.maxMarks || 100,
      ...(columnMode ? { displayMode: columnMode } : {}),
    }];
  });

  const validColumns = columns.length ? columns : [...DEFAULT_REPORT_CARD_SETTINGS.columns];
  const exams = validColumns.flatMap(({ examKey }) => examKey ? [examKey] : []);
  const requestedMode = settings?.displayMode;
  const displayMode = isPrePrimaryClass(className)
    ? "grades"
    : requestedMode === "marks" || requestedMode === "grades" || requestedMode === "both"
      ? requestedMode
      : DEFAULT_REPORT_CARD_SETTINGS.displayMode;
  const printStyle = settings?.printStyle === "royal" || settings?.printStyle === "monochrome"
    ? settings.printStyle
    : DEFAULT_REPORT_CARD_SETTINGS.printStyle;

  return {
    exams,
    columns: validColumns.map((column) => ({
      ...column,
      displayMode: isPrePrimaryClass(className) ? "grades" : column.displayMode || displayMode,
    })),
    displayMode,
    printStyle,
    ...(typeof settings?.remarks === "string" ? { remarks: settings.remarks } : {}),
  };
}

export function toggleReportExam(exams: ReportExamKey[], exam: ReportExamKey): ReportExamKey[] {
  if (exams.includes(exam)) {
    return exams.length > 1 ? exams.filter((item) => item !== exam) : exams;
  }
  return REPORT_EXAM_OPTIONS.map(({ key }) => key).filter((key) => exams.includes(key) || key === exam);
}

export function toggleAssessmentExam(settings: ReportCardSettings, exam: ReportExamKey): ReportCardSettings {
  const exists = settings.columns.some(({ examKey }) => examKey === exam);
  const examOrder = REPORT_EXAM_OPTIONS.map(({ key }) => key);
  const columns = exists
    ? settings.columns.filter(({ examKey }) => examKey !== exam)
    : [...settings.columns, ...DEFAULT_REPORT_CARD_SETTINGS.columns.filter(({ examKey }) => examKey === exam)];
  if (!columns.length) return settings;
  columns.sort((a, b) => {
    const aIdx = a.examKey ? examOrder.indexOf(a.examKey) : 999;
    const bIdx = b.examKey ? examOrder.indexOf(b.examKey) : 999;
    return aIdx - bIdx;
  });
  return { ...settings, columns, exams: columns.flatMap(({ examKey }) => examKey ? [examKey] : []) };
}

export function removeAssessmentColumn(settings: ReportCardSettings, id: string): ReportCardSettings {
  const columns = settings.columns.filter((column) => column.id !== id);
  if (!columns.length) return settings;
  return { ...settings, columns, exams: columns.flatMap(({ examKey }) => examKey ? [examKey] : []) };
}

export function addCustomAssessmentColumn(settings: ReportCardSettings): ReportCardSettings {
  const ids = new Set(settings.columns.map(({ id }) => id));
  let index = 1;
  while (ids.has(`custom-${index}`)) index++;
  const column: ReportAssessmentColumn = {
    id: `custom-${index}`,
    label: `Assessment ${index}`,
    maxMarks: 100,
    displayMode: settings.displayMode,
  };
  return { ...settings, columns: [...settings.columns, column] };
}

export function updateAssessmentColumn(
  settings: ReportCardSettings,
  id: string,
  changes: Partial<Pick<ReportAssessmentColumn, "label" | "maxMarks" | "displayMode">>,
): ReportCardSettings {
  return {
    ...settings,
    columns: settings.columns.map((column) => column.id === id ? { ...column, ...changes } : column),
  };
}

export function setReportDisplayMode(settings: ReportCardSettings, displayMode: ReportDisplayMode): ReportCardSettings {
  return {
    ...settings,
    displayMode,
    columns: settings.columns.map((column) => ({ ...column, displayMode })),
  };
}

export function reportColumnsForExams(
  settings: ReportCardSettings,
  exams: ReportExamKey[],
): ReportAssessmentColumn[] {
  return settings.columns.filter((column) => !column.examKey || exams.includes(column.examKey));
}