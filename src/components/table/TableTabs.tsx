"use client";

export const TABLE_TABS = [
  { id: "island", label: "Остров" },
  { id: "hand", label: "Рука" },
  { id: "rivals", label: "Соперники" },
  { id: "log", label: "Журнал" },
] as const;

export type TableTab = (typeof TABLE_TABS)[number]["id"];

export function TableTabs({
  tab,
  onTab,
  handCount,
}: {
  tab: TableTab;
  onTab: (tab: TableTab) => void;
  handCount: number;
}) {
  return (
    <nav className="table-tabs" aria-label="Зоны стола">
      {TABLE_TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`table-tab${tab === item.id ? " active" : ""}`}
          aria-current={tab === item.id ? "page" : undefined}
          onClick={() => onTab(item.id)}
        >
          {item.label}
          {item.id === "hand" && ` (${handCount})`}
        </button>
      ))}
    </nav>
  );
}
