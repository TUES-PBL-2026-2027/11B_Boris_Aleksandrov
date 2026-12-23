// The name of each tab and its icon.
export const tabs = [
  ["Днес", "today"],
  ["Календар", "calendar"],
  ["Пациенти", "users"],
  ["Обаждания", "phone"],
  ["Управление", "settings"],
] as const;
export type Tab = (typeof tabs)[number][0];
