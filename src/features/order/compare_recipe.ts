import { componentKey } from "../orders/excel_import/excel_order_import.ts";
import type { ExcelOrder } from "../orders/excel_import/excel_order_parser";
import type { OrderMapper } from "./order_store";

export interface Difference {
  field: string;
  excel: string;
  app: string;
}

export function compareRecipe(
  order: ExcelOrder,
  recipe: Pick<OrderMapper, "balance" | "addingComponents" | "dust" | "drainWeight">[],
  tare: number,
) {
  const differences: Difference[] = [];
  const weights: Difference[] = [];
  const format = (value?: number) => value === undefined ? "Не введено"
    : Number.isFinite(value) ? Number(value.toFixed(2)).toLocaleString("ru-RU") + " г" : "Ошибка ввода";
  function check(field: string, expected?: number, actual?: number, calculated = false) {
    const excel = format(expected);
    const app = format(actual);
    if (excel !== app) (calculated ? weights : differences).push({ field, excel, app });
  }

  check("Вес тары", order.tare, tare);
  const [base, ...steps] = recipe;
  const names = new Map<string, string>();
  for (const step of recipe) {
    for (const c of step.balance) names.set(componentKey(c.privateNumber), c.privateNumber);
  }
  const keys = order.components.map(c => componentKey(c.privateNumber));
  if (new Set(keys).size !== keys.length)
    return [{ field: "Номера компонентов", excel: "Есть повторения", app: "Сверка невозможна" }];
  for (const [key, name] of names) {
    if (!keys.includes(key)) differences.push({ field: "Компонент " + name, excel: "Нет", app: "Есть" });
  }
  order.components.forEach(({ privateNumber, standard }, i) => {
    if (!names.has(keys[i])) {
      differences.push({ field: "Компонент " + privateNumber, excel: "Есть", app: "Нет" });
      return;
    }
    const c = base.balance.find(c => componentKey(c.privateNumber) === keys[i]);
    check("Стандарт · " + privateNumber, standard, c?.weightCalcRecept ?? 0);
  });

  for (let i = 0; i < Math.max(steps.length, order.steps.length); i++) {
    const field = "Отпыл " + (i + 1);
    const step = steps[i];
    const expected = order.steps[i];
    if (!step || !expected) {
      differences.push({ field, excel: expected ? "Есть" : "Нет", app: step ? "Есть" : "Нет" });
      continue;
    }
    const gross = step.dust?.trim() ? Number(step.dust) + tare : undefined;
    check(field + " · вес остатка с тарой", expected.remainderGross, gross);
    check(field + " · слив", expected.drain ?? 0, step.drainWeight ?? 0);
    order.components.forEach(({ privateNumber }, j) => {
      if (!names.has(keys[j])) return;
      const k = step.balance.findIndex(c => componentKey(c.privateNumber) === keys[j]);
      const label = field + " · " + privateNumber;
      check(label + " · добавка", expected.additions[j] ?? 0, step.addingComponents[k]?.weight ?? 0);
      check(label + " · вес комп.", expected.weights[j], step.balance[k]?.weightCalcRecept ?? 0, i > 0);
    });
  }
  return differences.concat(weights);
}
