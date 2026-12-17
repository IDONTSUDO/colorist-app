import { useLiveQuery } from "dexie-react-hooks";
import { calculateThinnerCost, findThinnerPrice } from "../thinner_cost";
import React, { useState } from "react";
import type { OrderStore } from "../order_store";
import { observer } from "mobx-react-lite";
import { ModalV2 } from "../../../core/ui/modal/modal";

export const FinancialAccountingForm: React.FC<{ store: OrderStore }> =
  observer(({ store }) => {
    const { paintConsistency } = store.viewModel;
    const thinnerWeight = store.thinnerWeight;
    const readyPaint = paintConsistency === "Готовая";
    const repo = store.repository.paintComponentsDbRepository;
    const price = useLiveQuery(async () => {
      if (!readyPaint) return null;
      try {
        return findThinnerPrice(await repo.db.getRepository(repo.entity).toArray());
      } catch (error) {
        console.error(error);
        return "error" as const;
      }
    }, [repo, readyPaint]);
    const thinnerCost = calculateThinnerCost(
      paintConsistency, thinnerWeight, typeof price === "number" ? price : null,
    );
    const total = thinnerCost === undefined ? undefined : (
      store.getCostComponents().shortToDecimalPlaces(2) +
      store.getManufactureCostInTotal().shortToDecimalPlaces(2) +
      thinnerCost + (store.viewModel.markup ?? 0)
    ).shortToDecimalPlaces(2);

    // Состояния для полей формы
    const paymentMethodId = React.useId();
    const [markup, _] = useState<string>("");
    const [isFocused, setIsFocused] = useState<boolean>(false);

    // Проверка на ввод только числовых значений
    const isInvalid = markup !== "" && isNaN(Number(markup));

    // Базовые стили для лейблов
    const labelStyle: React.CSSProperties = {
      fontSize: "12px",
      fontWeight: 600,
      color: "var(--tx-4a5568)",
      textTransform: "uppercase",
      letterSpacing: "0.5px",
      marginBottom: "6px",
      display: "block",
    };

    const selectStyle: React.CSSProperties = {
      width: "100%",
      padding: "10px 12px",
      fontSize: "15px",
      border: "1px solid var(--bd-cbd5e1)",
      borderRadius: "6px",
      backgroundColor: "var(--bg-ffffff)",
      color: "var(--tx-718096)",
      outline: "none",
      cursor: "pointer",
      boxSizing: "border-box",
    };

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "24px",
          backgroundColor: "var(--bg-fafafa)",
          border: "1px solid var(--bd-e2e8f0)",
          borderRadius: "8px",
          padding: "24px",
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          maxWidth: "500px",
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: "16px",
            fontWeight: 600,
            color: "var(--tx-111111)",
          }}
        >
          Управление статусом финансов
        </h3>

        {/* Выпадающий список (Селект) */}
        <div>
          <label style={labelStyle}>Статус</label>
          <select
            value={store.viewModel.financeStatus}
            onChange={(e) => {
              store.updateForm({ financeStatus: e.target.value });
              store.updateOrder();
            }}
            style={selectStyle}
          >
            <option value="" disabled hidden>
              Выберите статус...
            </option>
            <option value="Оплачено">Оплачено</option>
            <option value="Ожидает оплаты">Ожидает оплаты</option>
            <option value="Долг">Долг</option>
          </select>
        </div>

        <div>
          <label htmlFor={paymentMethodId} style={labelStyle}>
            Способ оплаты
          </label>
          <select
            id={paymentMethodId}
            value={store.viewModel.paymentMethod ?? ""}
            onChange={(e) => {
              const value = e.currentTarget.value;
              store.updateForm({
                paymentMethod: value === "Картой" || value === "Наличными" ? value : null,
              });
              store.updateOrder();
            }}
            style={selectStyle}
          >
            <option value="">Не указан</option>
            <option value="Картой">Картой</option>
            <option value="Наличными">Наличными</option>
          </select>
        </div>

        {/* Себестоимость производства и сливов */}
        {store.componentsAddInRecept.isEmpty() ? (
          <></>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={labelStyle}>Себестоймость производства</label>
              <div
                style={{
                  backgroundColor: "var(--bg-ffffff)",
                  border: "1px solid var(--bd-e2e8f0)",
                  borderRadius: "6px",
                  overflow: "hidden",
                }}
              >
                {store.getManufactureCostBySteps().map((el) => (
                  <label
                    key={el.step}
                    title="отметьте, чтобы не учитывать себестоимость производства этого рецепта"
                    style={{
                      fontSize: "14px",
                      color: "var(--tx-4a5568)",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 14px",
                      borderBottom: "1px solid var(--bd-e2e8f0)",
                      cursor: "pointer",
                      userSelect: "none",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={el.excluded}
                      onChange={(e) =>
                        store.toggleManufactureStep(el.step, e.target.checked)
                      }
                      style={{ width: 16, height: 16, cursor: "pointer" }}
                    />
                    <span
                      style={{
                        flex: 1,
                        opacity: el.excluded ? 0.5 : 1,
                        textDecoration: el.excluded
                          ? "line-through"
                          : undefined,
                      }}
                    >
                      Отпыл {el.step}
                    </span>
                    <strong
                      style={{
                        color: "var(--tx-1a202c)",
                        opacity: el.excluded ? 0.5 : 1,
                        textDecoration: el.excluded
                          ? "line-through"
                          : undefined,
                      }}
                    >
                      {el.cost.shortToDecimalPlaces(2)} ₽
                    </strong>
                  </label>
                ))}
                <label
                  style={{
                    fontSize: "14px",
                    color: "var(--tx-4a5568)",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "12px 14px",
                    backgroundColor: "var(--bg-f8fafc)",
                    cursor: "pointer",
                    userSelect: "none",
                  }}
                  title="не учитывать все отпылы — итог только по сливам"
                >
                  <input
                    type="checkbox"
                    checked={store.isAllManufactureExcluded()}
                    onChange={(e) =>
                      store.setIgnoreManufactureCost(e.target.checked)
                    }
                    style={{ width: 16, height: 16, cursor: "pointer" }}
                  />
                  <span style={{ flex: 1 }}>Итого в расчёт:</span>
                  <strong style={{ color: "var(--tx-1a202c)" }}>
                    {store.getManufactureCostInTotal().shortToDecimalPlaces(2)}{" "}
                    ₽
                  </strong>
                </label>
              </div>
              <div style={{ fontSize: 12, color: "var(--tx-718096)", marginTop: 6 }}>
                Отметьте отпылы, себестоймость производства которых не
                учитывать. Галочка у «Итого» — не учитывать все (считать только
                по сливам).
              </div>
            </div>

            <div>
              <label style={labelStyle}>Себестоймость сливов</label>
              <div
                style={{
                  backgroundColor: "var(--bg-ffffff)",
                  border: "1px solid var(--bd-e2e8f0)",
                  borderRadius: "6px",
                  overflow: "hidden",
                }}
              >
                {store.getDrainsCost().isEmpty() ? (
                  <div
                    style={{
                      padding: "12px 14px",
                      fontSize: "14px",
                      color: "var(--tx-718096)",
                    }}
                  >
                    сливы не заданы — введите граммы в таблицах слива
                  </div>
                ) : (
                  store.getDrainsCost().map((el) => {
                    const off: React.CSSProperties = {
                      opacity: el.excluded ? 0.5 : 1,
                      textDecoration: el.excluded ? "line-through" : undefined,
                    };
                    return (
                      <label
                        key={el.number}
                        title="отметьте, чтобы не учитывать себестоимость этого слива"
                        style={{
                          fontSize: "14px",
                          color: "var(--tx-4a5568)",
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "10px 14px",
                          borderBottom: "1px solid var(--bd-e2e8f0)",
                          cursor: "pointer",
                          userSelect: "none",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={el.excluded}
                          onChange={(e) =>
                            store.toggleDrain(el.number, e.target.checked)
                          }
                          style={{ width: 16, height: 16, cursor: "pointer" }}
                        />
                        <span style={{ flex: 1, ...off }}>
                          {el.number} слив · {el.weight.shortToDecimalPlaces(2)}{" "}
                          г
                        </span>
                        <strong style={{ color: "var(--tx-1a202c)", ...off }}>
                          {el.cost.shortToDecimalPlaces(2)} ₽
                        </strong>
                      </label>
                    );
                  })
                )}
                <div
                  // onClick={() => store.openReportComponentsModal()}
                  title="подробно по компонентам"
                  style={{
                    fontSize: "14px",
                    color: "var(--tx-4a5568)",
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "12px 14px",
                    backgroundColor: "var(--bg-f8fafc)",
                    cursor: "pointer",
                  }}
                >
                  <span>Итого себестоймость сливов:</span>
                  <strong style={{ color: "var(--tx-1a202c)" }}>
                    {store.getCostComponents().shortToDecimalPlaces(2)} ₽
                  </strong>
                </div>
              </div>
              <div style={{ fontSize: 12, color: "var(--tx-718096)", marginTop: 6 }}>
                Отметьте сливы, себестоймость которых не учитывать.
              </div>
            </div>
          </div>
        )}

        {readyPaint && (
          <div>
            <div style={labelStyle}>Себестоимость растворителя</div>
            <div style={{
              display: "flex", justifyContent: "space-between", gap: 12,
              padding: "12px 14px", borderRadius: 6, fontSize: 14,
              border: "1px solid var(--bd-e2e8f0)", background: "var(--bg-ffffff)",
            }}>
              <span>
                {thinnerWeight == null ? "Вес не указан в рецепте" : `${thinnerWeight} г`}
                {typeof price === "number" && thinnerWeight != null && ` × ${price} ₽/г`}
              </span>
              <strong>{thinnerCost == null || thinnerWeight == null ? "—" : `${thinnerCost} ₽`}</strong>
            </div>
            {price === undefined && <div>Проверяем цену растворителя…</div>}
            {(price === null || price === "error") && (
              <div role="alert" style={{ marginTop: 8, padding: 10, fontSize: 13,
                border: "1px solid #d97706", borderRadius: 6 }}>
                {price === "error"
                  ? "Не удалось загрузить цену растворителя. Откройте вкладку повторно."
                  : "Цена растворителя не указана. В разделе «Компоненты» укажите «Растворитель» или «Разбавитель» в поле «Приватный номер» и задайте цену за грамм больше нуля."}
              </div>
            )}
          </div>
        )}

        {/* Поле ввода: стоймость работ */}
        <div>
          <label style={labelStyle}>стоймость работ</label>
          <div style={{ position: "relative" }}>
            <input
              type="text"
              value={store.viewModel.markup?.toString()}
              onChange={(e) => {
                store.updateForm({ markup: Number(e.target.value) });
                store.updateOrder();
              }}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Введите сумму..."
              style={{
                width: "100%",
                padding: "10px 12px",
                fontSize: "15px",
                border: "1px solid",
                borderColor: isInvalid
                  ? "#ef4444"
                  : isFocused
                    ? "#4f46e5"
                    : "var(--bd-cbd5e1)",
                borderRadius: "6px",
                backgroundColor: "var(--bg-ffffff)",
                color: "var(--tx-1a202c)",
                outline: "none",
                boxSizing: "border-box",
                boxShadow: isInvalid
                  ? "0 0 0 3px rgba(239, 68, 68, 0.1)"
                  : isFocused
                    ? "0 0 0 3px rgba(79, 70, 229, 0.1)"
                    : "none",
                transition: "all 0.2s",
              }}
            />
          </div>
          {/* Сообщение об ошибке валидации */}
          {isInvalid && (
            <span
              style={{
                fontSize: "12px",
                color: "var(--tx-ef4444)",
                marginTop: "6px",
                display: "block",
              }}
            >
              Предупреждение: допускаются только числа
            </span>
          )}
        </div>

        <div
          style={{
            marginTop: "8px",
            paddingTop: "16px",
            borderTop: "1px solid var(--bd-e2e8f0)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: "15px", fontWeight: 600, color: "var(--tx-4a5568)" }}>
            Итоговая стоимость для клиента:
          </span>
          <strong
            style={{ fontSize: "20px", fontWeight: 700, color: "var(--tx-4f46e5)" }}
          >
            {total === undefined ? "—" : `${total} ₽`}
          </strong>
        </div>
        <ModalV2
          isOpen={store.reportComponentsModalIsOpen}
          onClose={() => store.closeReportComponentsModal()}
          children={
            <>
              {store.getOrderStatisticComponents().map((el, i) => {
                return (
                  <div
                    key={i}
                    style={{ border: "1px solid", padding: 10, margin: 10 }}
                  >
                    <TextBar
                      left={el.privateNumber}
                      right="приватный компонент"
                    />
                    <TextBar
                      left={el.costPrice.shortToDecimalPlaces(2)}
                      right="цена за грамм компонента"
                    />
                    <TextBar
                      left={el.weightInTheRecipe.shortToDecimalPlaces(2)}
                      right="вес в рецепте"
                    />
                    <TextBar
                      left={el.finalCostOfTheComponent.shortToDecimalPlaces(2)}
                      right="финальная себе стоймость компонента"
                    />
                  </div>
                );
              })}
            </>
          }
        />
      </div>
    );
  });
const TextBar: React.FC<{ left: string | number; right: string | number }> = ({
  left,
  right,
}) => {
  return (
    <div style={{ display: "flex" }}>
      <div>{right} :</div>
      <div>{left}</div>
    </div>
  );
};
