import { Modal, Radio } from "antd";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import type { OrderStore } from "./order_store";

const grams = (weight: number) =>
  weight.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " г";

export const StartFrom = observer(({ store }: { store: OrderStore }) => {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState("");
  const options = open ? store.componentsAddInRecept.slice(1).flatMap((_, i) => {
    const index = i + 1;
    const kinds = ["spray", "drain"] as const;
    return kinds.flatMap(kind => {
      const parts = store.startingComponents(index, kind);
      if (!parts.length) return [];
      const total = parts.reduce((sum, p) => sum + p.weight, 0);
      return [{
        kind, index, parts, key: kind + index,
        label: `${kind === "drain" ? "Слив" : "Отпыл"} ${index} · ${grams(total)}`,
      }];
    });
  }) : [];
  const selected = options.find(o => o.key === choice);

  return <>
    <button type="button"
      style={{
        marginLeft: 10, padding: "10px 18px", borderRadius: 8, fontSize: 14,
        fontWeight: 500, cursor: "pointer", border: "none", whiteSpace: "nowrap",
        background: "var(--bg-rgb-240-242-245)", color: "var(--tx-rgb-74-85-104)",
      }}
      onClick={() => { setChoice(""); setOpen(true); }}
    >
      начать заказ с…
    </button>
    <Modal open={open} title="Начать заказ с…" cancelText="Отмена"
      okText="Заменить рецепт" okButtonProps={{ disabled: !selected }}
      onCancel={() => setOpen(false)}
      onOk={() => {
        if (!selected) return;
        void store.startFrom(selected.index, selected.kind);
        setOpen(false);
      }}
    >
      <p>Выбранный состав станет стандартом и первым отпылом текущего заказа.
        Остальные отпылы, сливы, остатки и добавки будут удалены.
        Вес тары сохранится.</p>
      {!options.length && <p>Нет отпылов или сливов с положительным весом.</p>}
      <Radio.Group value={choice} onChange={e => setChoice(e.target.value)}
        style={{ display: "grid", gap: 8, maxHeight: "35vh", overflowY: "auto" }}>
        {options.map(o => <Radio key={o.key} value={o.key}>{o.label}</Radio>)}
      </Radio.Group>
      {selected && <div style={{ marginTop: 16 }} aria-live="polite">
        <strong>Новый отпыл 1</strong>
        <div>{selected.parts.map(p => `№${p.privateNumber} — ${grams(p.weight)}`).join(", ")}</div>
      </div>}
    </Modal>
  </>;
});
