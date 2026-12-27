import { memo, useEffect, useMemo, useRef } from "react";
import { observer } from "mobx-react-lite";
import { Tooltip } from "antd";
import Flag from "@mui/icons-material/Flag";
import Add from "@mui/icons-material/Add";
import Remove from "@mui/icons-material/Remove";
import Scale from "@mui/icons-material/Scale";
import WaterDrop from "@mui/icons-material/WaterDrop";
import Air from "@mui/icons-material/Air";
import Palette from "@mui/icons-material/Palette";
import Calculate from "@mui/icons-material/Calculate";
import Edit from "@mui/icons-material/Edit";
import type { OrderStore } from "../order_store";
import "./order_timeline.css";

type Snapshot = Pick<OrderStore, "componentsAddInRecept" | "addingComponentsTable" |
  "selectReceptIndex" | "selectReceptWeight" | "weightContainers"> &
  Pick<OrderStore["viewModel"], "thinnerWeight" | "manufactureExcludedSteps" | "drainExcludedNumbers">;

const grams = (a: unknown, b: unknown) => `${a ?? "—"} → ${b ?? "—"} г`;
const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);

function describe(previous: string | undefined, snapshot: string) {
  if (!previous) return { Icon: Flag, label: "Начало сохранённой истории" };
  const a: Snapshot = JSON.parse(previous);
  const b: Snapshot = JSON.parse(snapshot);
  const old = a.componentsAddInRecept;
  const next = b.componentsAddInRecept;
  for (const [first, last, name] of [
    [a.addingComponentsTable, b.addingComponentsTable, "Компоненты"],
    [old, next, "Колонки рецепта"],
  ] as const) {
    if (first.length !== last.length) {
      return { Icon: last.length > first.length ? Add : Remove,
        label: `${name} · ${first.length} → ${last.length}` };
    }
  }
  if (a.weightContainers !== b.weightContainers)
    return { Icon: Scale, label: "Вес тары · " + grams(a.weightContainers, b.weightContainers) };
  if (a.thinnerWeight !== b.thinnerWeight)
    return { Icon: WaterDrop, label: "Разбавитель · " + grams(a.thinnerWeight, b.thinnerWeight) };
  if (a.selectReceptIndex !== b.selectReceptIndex)
    return { Icon: Palette, label: b.selectReceptIndex == null ? "Выбор рецепта снят" :
      `Выбран рецепт №${b.selectReceptIndex + 1}` };
  if (a.selectReceptWeight !== b.selectReceptWeight)
    return { Icon: Scale, label: "Вес рецепта · " + grams(a.selectReceptWeight, b.selectReceptWeight) };
  if (changed(a.manufactureExcludedSteps, b.manufactureExcludedSteps) ||
      changed(a.drainExcludedNumbers, b.drainExcludedNumbers))
    return { Icon: Calculate, label: "Изменён состав расчёта себестоимости" };
  for (const [i, column] of next.entries()) {
    const prev = old[i];
    const prefix = `Рецепт №${i + 1} · `;
    if (prev.dust !== column.dust)
      return { Icon: Air, label: prefix + "остаток после отпыла · " + grams(prev.dust, column.dust) };
    if (prev.drainWeight !== column.drainWeight)
      return { Icon: WaterDrop, label: prefix + "слив · " + grams(prev.drainWeight, column.drainWeight) };
    if (prev.showDrain !== column.showDrain || prev.drainAppliedTo !== column.drainAppliedTo ||
        changed(prev.drainComponents, column.drainComponents))
      return { Icon: WaterDrop, label: prefix + "изменён слив" };
    for (const [j, component] of column.balance.entries()) {
      const weight = prev.balance[j]?.weightCalcRecept;
      if (component && weight !== component.weightCalcRecept)
        return { Icon: Scale, label: prefix + (component.privateNumber || "компонент") +
          " · " + grams(weight, component.weightCalcRecept) };
    }
  }
  return { Icon: Edit, label: "Изменён рецепт" };
}

const Step = memo(function Step({ previous, snapshot, index, active, onSelect }: {
  previous?: string;
  snapshot: string;
  index: number;
  active: number;
  onSelect: (index: number) => void;
}) {
  const { Icon, label } = useMemo(() => describe(previous, snapshot), [previous, snapshot]);
  const status = index === active ? "Текущий шаг" : index > active ? "Повторить до шага" : "Вернуться к шагу";
  const title = `${status} ${index + 1} · ${label}`;
  return (
    <Tooltip title={title} trigger={["hover", "focus"]}>
      <button type="button" aria-label={title} aria-current={index === active ? "step" : undefined}
        className={index > active ? "future" : undefined} onClick={() => onSelect(index)}>
        <Icon fontSize="small" />
      </button>
    </Tooltip>
  );
});

export const OrderTimeline = observer(({ store }: { store: OrderStore }) => {
  const { past, current, future } = store.history.state;
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    track.current?.querySelector('[aria-current="step"]')?.scrollIntoView({
      block: "nearest", inline: "nearest",
    });
  }, [current, past.length]);
  if (!current) return null;
  const steps = [...past, current, ...future.reverse()];
  return (
    <nav className="order-timeline" aria-label="История изменений заказа">
      <strong>История · {past.length + 1} / {steps.length}</strong>
      <div ref={track}>
        {steps.map((snapshot, index) => (
          <Step key={index} index={index} active={past.length} previous={steps[index - 1]}
            snapshot={snapshot} onSelect={store.goToHistoryStep} />
        ))}
      </div>
    </nav>
  );
});
