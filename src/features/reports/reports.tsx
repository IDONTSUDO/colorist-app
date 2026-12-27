import { useEffect, useMemo, useState } from "react";
import { Select } from "antd";
import { loadCars, normalizeCarName } from "../cars/car_picker";
import { ORDER_STATUS_READY, type OrderViewModel } from "../orders/orders_db_model";
import { observer } from "mobx-react-lite";
import { useNavigate } from "react-router-dom";
import { useStore } from "../../core/helper/use_store";
import { ReportsStore, ReportType, reportTypes } from "./reports_store";
import { CrudPage } from "../../core/ui/page/crud_page";
import { Calendar } from "../../core/ui/callendar/callendar";
import { Button, ButtonType } from "../../core/ui/button/Button";
import { TextV2 } from "../../core/ui/text/text";
import { OrderPath } from "../order/order";
import { isBackgroundOpen, orderTabsStore } from "../order/order_tabs_store";
import { ClientPicker, clientFullName } from "../clients/client_picker";
import { orderDate } from "../orders/orders_db_repository";

export const ReportsPath = "/reports";

const border = "1px solid var(--bd-oklch-92-9-0-013-255-508)";
const muted = "var(--tx-8fa1b9)";

const formatDate = (d: Date | number) =>
  new Date(d).toLocaleDateString("ru-RU");

const formatPhone = (phone?: string) => (phone ? phone.phoneMapper() : "");

const formatMoney = (n: number) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";

const formatNumber = (n: number) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 1 });

const HOUR = 60 * 60 * 1000;
// < 1 ч / 5 ч / 2,5 дн
const formatDuration = (ms?: number) => {
  if (ms === undefined) return "—";
  if (ms < HOUR) return "< 1 ч";
  if (ms < 24 * HOUR) return `${Math.round(ms / HOUR)} ч`;
  return `${formatNumber(ms / (24 * HOUR))} дн`;
};

type StoreProps = { store: ReportsStore };

export const Reports = observer(() => {
  const store = useStore(ReportsStore);
  const current = reportTypes.find((r) => r.type === store.reportType);

  return (
    <CrudPage
      feature={ReportsPath}
      pageName="Отчеты"
      // CrudPage only touches modal/loading fields when isNeedTable=false
      store={store as any}
      isNeedTable={false}
      body={
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            paddingBottom: 40,
          }}
        >
          {current === undefined ? (
            <ReportTypePicker store={store} />
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Button
                  text="← Другой отчет"
                  style={{ width: "max-content" }}
                  onClick={() => store.backToReportTypes()}
                />
                <TextV2 style={{ fontSize: 18 }} text={current.title} />
              </div>
              {store.reportType === ReportType.clientOrders && (
                <ClientOrdersReportView store={store} />
              )}
              {store.reportType === ReportType.carOrders && (
                <CarOrdersReportView store={store} />
              )}
              {store.reportType === ReportType.revenue && (
                <RevenueReportView store={store} />
              )}
              {store.reportType === ReportType.operations && (
                <OperationsReportView store={store} />
              )}
              {store.reportType === ReportType.productivity && (
                <ProductivityReportView store={store} />
              )}
            </>
          )}
        </div>
      }
    />
  );
});

const ReportTypePicker = observer(({ store }: StoreProps) => (
  <>
    <TextV2 color={muted} text="Выберите вид отчета" />
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
      {reportTypes.map((r) => (
        <div
          key={r.type}
          role="button"
          tabIndex={0}
          onClick={() => store.selectReportType(r.type)}
          onKeyDown={(e) => e.key === "Enter" && store.selectReportType(r.type)}
          style={{ ...card, width: 300, cursor: "pointer" }}
        >
          <TextV2 style={{ fontSize: 18 }} text={r.title} />
          <div style={{ color: muted, marginTop: 6 }}>{r.description}</div>
        </div>
      ))}
    </div>
  </>
));

const PeriodField = observer(
  ({ store, label }: StoreProps & { label: string }) => (
    <>
      <TextV2 color={muted} text={label} />
      <div style={{ height: 6 }} />
      <Calendar value={store.range} onChange={store.setRange} />
    </>
  ),
);

const SubmitButton = observer(
  ({
    store,
    ready,
    onClick,
  }: StoreProps & { ready: boolean; onClick: () => void }) => (
    <Button
      text={store.isLoading ? "Формирование..." : "Сформировать отчет"}
      type={ready ? ButtonType.gray : ButtonType.default}
      style={{ width: "max-content" }}
      onClick={() => {
        if (!store.isLoading) onClick();
      }}
    />
  ),
);

const ClientOrdersReportView = observer(({ store }: StoreProps) => {
  const report = store.report;
  return (
    <>
      <div style={{ ...card, maxWidth: 680 }}>
        <ClientPicker
          label="1. Клиент"
          value={store.selectedClient?.id}
          onChange={store.setClient}
        />
        <div style={{ height: 20 }} />
        <PeriodField store={store} label="2. Период" />

        <div style={{ height: 20 }} />
        <SubmitButton
          store={store}
          ready={!!store.selectedClient && !!store.range.startDate}
          onClick={() => store.createReport()}
        />
      </div>

      {report && (
        <div style={card}>
          <TextV2
            style={{ fontSize: 18 }}
            text={`Отчет: ${clientFullName(report.client)}`}
          />
          <div style={{ color: muted, marginTop: 4 }}>
            {formatPhone(report.client.numberPhone)} · период{" "}
            {formatDate(report.startDate)} — {formatDate(report.endDate)} ·
            заказов: {report.orders.length}
          </div>
          <div style={{ height: 16 }} />
          {report.orders.length === 0 ? (
            <div style={{ color: muted }}>За выбранный период заказов нет</div>
          ) : (
            <Table
              headers={[
                "Дата",
                "Авто",
                "Код краски",
                "Цвет",
                "Объем",
                "Статус",
                "Оплата",
                "",
              ]}
            >
              {report.orders.map((order) => (
                <tr key={order.id}>
                  <td style={td}>{formatDate(orderDate(order))}</td>
                  <td style={td}>{order.auto || "—"}</td>
                  <td style={td}>{order.codePaint || "—"}</td>
                  <td style={td}>{order.color || "—"}</td>
                  <td style={td}>
                    {order.theVolumeOfPainTheCustomerWant || "—"}
                  </td>
                  <td style={td}>{order.statusOrder}</td>
                  <td style={td}>{order.financeStatus}</td>
                  <td style={td}>
                    <OpenOrderLink id={order.id!} />
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}
    </>
  );
});

const CarOrdersReportView = observer(({ store }: StoreProps) => {
  const [selected, setSelected] = useState<string>();
  const [data, setData] = useState<{ cars: string[]; orders: OrderViewModel[] }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const repo = store.ordersDbRepository;
    Promise.all([
      loadCars(),
      repo.db.getRepository(repo.entity).where("statusOrder").equals(ORDER_STATUS_READY).toArray(),
    ])
      .then(([cars, orders]) => {
        if (active) setData({ cars, orders });
      })
      .catch((error) => {
        console.error(error);
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, [store]);

  const options = useMemo(() => {
    const names = new Map<string, string>();
    for (const name of [...(data?.cars ?? []), ...(data?.orders.map(o => o.auto) ?? [])]) {
      const key = normalizeCarName(name ?? "");
      if (key && !names.has(key)) names.set(key, name.trim());
    }
    return Array.from(names, ([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "ru", { numeric: true }));
  }, [data]);

  const orders = useMemo(() => {
    if (!selected || !data) return [];
    const date = (o: OrderViewModel) => o.readyAt ?? orderDate(o) ?? 0;
    return data.orders
      .filter(o => normalizeCarName(o.auto ?? "") === selected)
      .sort((a, b) => date(b) - date(a));
  }, [data, selected]);
  const clients = new Map(store.allClients.map(c => [c.id, clientFullName(c)]));

  if (failed) return <div role="alert">Не удалось загрузить автомобили и заказы</div>;
  return (
    <>
      <div style={{ ...card, maxWidth: 680 }}>
        <label htmlFor="report-car">Автомобиль</label>
        <Select
          id="report-car"
          style={{ width: "100%", marginTop: 8 }}
          size="large"
          showSearch
          allowClear
          loading={!data}
          disabled={!data}
          placeholder="Введите марку или модель"
          notFoundContent="Автомобили не найдены"
          options={options}
          filterOption={(query, option) =>
            normalizeCarName(query).split(" ").every(word => option?.value.includes(word))
          }
          value={selected}
          onChange={setSelected}
        />
      </div>
      {selected && (
        <div style={card}>
          <TextV2 style={{ fontSize: 18 }}
            text={orders.length ? `Выполнено заказов за всё время: ${orders.length}` : "Выполненных заказов нет"}
          />
          {orders.length > 0 && (
            <Table headers={["№", "Создан", "Готов", "Клиент", "Код краски", "Цвет", "Объем", "Оплата", ""]}>
              {orders.map(order => (
                <tr key={order.id}>
                  <td style={td}>{order.id}</td>
                  <td style={td}>{orderDate(order) ? formatDate(orderDate(order)) : "—"}</td>
                  <td style={td}>{order.readyAt ? formatDate(order.readyAt) : "—"}</td>
                  <td style={td}>{order.client != null ? clients.get(order.client) ?? "—" : "—"}</td>
                  <td style={td}>{order.codePaint || "—"}</td>
                  <td style={td}>{order.color || "—"}</td>
                  <td style={td}>{order.theVolumeOfPainTheCustomerWant || "—"}</td>
                  <td style={td}>{order.financeStatus || "—"}</td>
                  <td style={td}><OpenOrderLink id={order.id!} /></td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}
    </>
  );
});

const RevenueReportView = observer(({ store }: StoreProps) => {
  const report = store.revenueReport;
  return (
    <>
      <div style={{ ...card, maxWidth: 680 }}>
        <PeriodField store={store} label="Период" />
        <div style={{ height: 20 }} />
        <SubmitButton
          store={store}
          ready={!!store.range.startDate}
          onClick={() => store.createRevenueReport()}
        />
      </div>

      {report && (
        <div style={card}>
          <TextV2 style={{ fontSize: 18 }} text="Отчет по выручке" />
          <div style={{ color: muted, marginTop: 4 }}>
            период {formatDate(report.startDate)} — {formatDate(report.endDate)}{" "}
            · заказов: {report.rows.length}
          </div>
          <div style={{ height: 16 }} />

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Stat label="Выручка" value={formatMoney(report.total)} accent />
            <Stat label="Себестоимость" value={formatMoney(report.cost)} />
            <Stat label="стоймость работ" value={formatMoney(report.markup)} />
          </div>

          {report.byStatus.length > 0 && (
            <>
              <div style={{ height: 16 }} />
              <TextV2 color={muted} text="По статусу оплаты" />
              <div style={{ height: 6 }} />
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                {report.byStatus.map((s) => (
                  <Stat
                    key={s.status}
                    label={`${s.status} · ${s.count}`}
                    value={formatMoney(s.total)}
                  />
                ))}
              </div>
            </>
          )}

          <div style={{ height: 16 }} />
          {report.rows.length === 0 ? (
            <div style={{ color: muted }}>За выбранный период заказов нет</div>
          ) : (
            <Table
              headers={[
                "Дата",
                "Клиент",
                "Авто",
                "Оплата",
                "Себестоимость",
                "стоймость работ",
                "Итого",
                "",
              ]}
            >
              {report.rows.map(({ order, clientName, finance }) => (
                <tr key={order.id}>
                  <td style={td}>{formatDate(orderDate(order))}</td>
                  <td style={td}>{clientName || "—"}</td>
                  <td style={td}>{order.auto || "—"}</td>
                  <td style={td}>{order.financeStatus}</td>
                  <td style={tdNum}>
                    {formatMoney(
                      finance.componentsCost + finance.manufactureCost,
                    )}
                  </td>
                  <td style={tdNum}>{formatMoney(finance.markup)}</td>
                  <td style={{ ...tdNum, fontWeight: 600 }}>
                    {formatMoney(finance.total)}
                  </td>
                  <td style={td}>
                    <OpenOrderLink id={order.id!} />
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}
    </>
  );
});

const OperationsReportView = observer(({ store }: StoreProps) => {
  const report = store.operationsReport;
  return (
    <>
      <div style={{ ...card, maxWidth: 680 }}>
        <PeriodField store={store} label="Дата создания заказа" />
        <div style={{ color: muted, fontSize: 13, margin: "8px 0 20px" }}>
          Обе даты включены. Учитываются все заказы независимо от статуса.
          Каждый шаг рецепта считается одним отпылом, каждый слив с положительным весом — одним сливом.
        </div>
        <SubmitButton
          store={store}
          ready={!!store.range.startDate}
          onClick={store.createOperationsReport}
        />
      </div>
      {report && (
        <div style={{ ...card, display: "grid", gap: 16, minWidth: 0, gridTemplateColumns: "minmax(0, 1fr)" }}>
          <TextV2
            style={{ fontSize: 18 }}
            text={`Сливы и отпылы за ${formatDate(report.startDate)} — ${formatDate(report.endDate)}`}
          />
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Stat label="Заказов" value={String(report.rows.length)} />
            <Stat label="Сливов" value={String(report.drains)} accent />
            <Stat label="Отпылов" value={String(report.attempts)} accent />
          </div>
          {report.rows.length === 0 ? (
            <TextV2 color={muted} text="За выбранный период заказов нет" />
          ) : (
            <Table headers={["№ заказа", "Создан", "Авто", "Код краски", "Цвет", "Сливов", "Отпылов", ""]}>
              {report.rows.map(({ order, drains, attempts }) => (
                <tr key={order.id}>
                  <td style={td}>{order.id}</td>
                  <td style={td}>{formatDate(orderDate(order))}</td>
                  <td style={td}>{order.auto || "—"}</td>
                  <td style={td}>{order.codePaint || "—"}</td>
                  <td style={td}>{order.color || "—"}</td>
                  <td style={td}>{drains}</td>
                  <td style={td}>{attempts}</td>
                  <td style={td}><OpenOrderLink id={order.id!} /></td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}
    </>
  );
});

const ProductivityReportView = observer(({ store }: StoreProps) => {
  const report = store.productivityReport;
  const workDays = report?.days.length ?? 0;
  return (
    <>
      <div style={{ ...card, maxWidth: 680 }}>
        <PeriodField store={store} label="Период" />
        <div style={{ color: muted, fontSize: 13, marginTop: 8 }}>
          Заказ попадает в отчет по дате, когда его перевели в «Готов»
        </div>
        <div style={{ height: 20 }} />
        <SubmitButton
          store={store}
          ready={!!store.range.startDate}
          onClick={() => store.createProductivityReport()}
        />
      </div>

      {report && (
        <div style={card}>
          <TextV2 style={{ fontSize: 18 }} text="Производительность труда" />
          <div style={{ color: muted, marginTop: 4 }}>
            период {formatDate(report.startDate)} — {formatDate(report.endDate)}{" "}
            · рабочих дней: {workDays}
          </div>
          <div style={{ height: 16 }} />

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Stat
              label="Готово заказов"
              value={String(report.rows.length)}
              accent
            />
            <Stat label="Новых заказов" value={String(report.newCount)} />
            <Stat
              label="Срок выполнения, в среднем"
              value={formatDuration(report.avgLeadTimeMs)}
            />
            <Stat
              label="Отпылов на заказ, в среднем"
              value={
                report.avgAttempts === undefined
                  ? "—"
                  : formatNumber(report.avgAttempts)
              }
            />
            <Stat
              label="Сделано краски"
              value={`${formatNumber(report.volume)} г`}
            />
            <Stat label="Стоимость работ" value={formatMoney(report.markup)} />
          </div>

          {workDays > 0 && (
            <>
              <div style={{ height: 16 }} />
              <TextV2 color={muted} text="На рабочий день" />
              <div style={{ height: 6 }} />
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <Stat
                  label="Заказов"
                  value={formatNumber(report.rows.length / workDays)}
                />
                <Stat
                  label="Краски"
                  value={`${formatNumber(report.volume / workDays)} г`}
                />
                <Stat
                  label="Стоимость работ"
                  value={formatMoney(report.markup / workDays)}
                />
              </div>
            </>
          )}

          {report.undatedReadyCount > 0 && (
            <div style={{ color: muted, fontSize: 13, marginTop: 12 }}>
              Не учтено готовых заказов без даты готовности:{" "}
              {report.undatedReadyCount}. Это заказы, закрытые до того, как
              дата готовности стала сохраняться.
            </div>
          )}

          <div style={{ height: 16 }} />
          {report.rows.length === 0 ? (
            <div style={{ color: muted }}>
              За выбранный период готовых заказов нет
            </div>
          ) : (
            <>
              <TextV2 color={muted} text="По дням" />
              <div style={{ height: 6 }} />
              <Table headers={["День", "Готово", "Краски", "Стоимость работ"]}>
                {report.days.map((d) => (
                  <tr key={d.day}>
                    <td style={td}>{formatDate(d.day)}</td>
                    <td style={tdNum}>{d.count}</td>
                    <td style={tdNum}>{formatNumber(d.volume)} г</td>
                    <td style={tdNum}>{formatMoney(d.markup)}</td>
                  </tr>
                ))}
              </Table>

              <div style={{ height: 16 }} />
              <TextV2 color={muted} text="Заказы" />
              <div style={{ height: 6 }} />
              <Table
                headers={[
                  "Готов",
                  "Создан",
                  "Срок",
                  "Клиент",
                  "Авто",
                  "Отпылов",
                  "Объем",
                  "Стоимость работ",
                  "",
                ]}
              >
                {report.rows.map((r) => (
                  <tr key={r.order.id}>
                    <td style={td}>{formatDate(r.order.readyAt!)}</td>
                    <td style={td}>{formatDate(orderDate(r.order))}</td>
                    <td style={tdNum}>{formatDuration(r.leadTimeMs)}</td>
                    <td style={td}>{r.clientName || "—"}</td>
                    <td style={td}>{r.order.auto || "—"}</td>
                    <td style={tdNum}>{r.attempts || "—"}</td>
                    <td style={tdNum}>
                      {r.volume ? `${formatNumber(r.volume)} г` : "—"}
                    </td>
                    <td style={tdNum}>{formatMoney(r.markup)}</td>
                    <td style={td}>
                      <OpenOrderLink id={r.order.id!} />
                    </td>
                  </tr>
                ))}
              </Table>
            </>
          )}
        </div>
      )}
    </>
  );
});

const Stat = ({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) => (
  <div style={{ border, borderRadius: 8, padding: "10px 14px", minWidth: 160 }}>
    <div style={{ color: muted, fontSize: 13 }}>{label}</div>
    <div style={{ fontSize: accent ? 22 : 18, fontWeight: 600 }}>{value}</div>
  </div>
);

const Table = ({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) => (
  <div style={{ overflowX: "auto", border, borderRadius: 6 }}>
    <table style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead>
        <tr>
          {headers.map((h, i) => (
            <th key={i} style={th}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

// Ctrl/Cmd+клик или колёсико — открыть заказ во вкладке в фоне
const OpenOrderLink = ({ id }: { id: number }) => {
  const navigate = useNavigate();
  return (
    <span
      title="Ctrl/Cmd+клик или колёсико — открыть в новой вкладке"
      style={{ textDecoration: "underline", cursor: "pointer" }}
      onClick={(e) => {
        orderTabsStore.open(id);
        if (!isBackgroundOpen(e)) navigate(OrderPath + "/" + id);
      }}
      onAuxClick={(e) => e.button === 1 && orderTabsStore.open(id)}
    >
      открыть
    </span>
  );
};

const card: React.CSSProperties = {
  border,
  borderRadius: 8,
  padding: 20,
};

const th: React.CSSProperties = {
  textAlign: "left",
  backgroundColor: "var(--bg-000)",
  color: "#fff",
  padding: "8px 10px",
  fontSize: 14,
  fontWeight: 500,
  whiteSpace: "nowrap",
};

const td: React.CSSProperties = {
  padding: "8px 10px",
  borderBottom: border,
  fontSize: 14,
};

const tdNum: React.CSSProperties = {
  ...td,
  textAlign: "right",
  whiteSpace: "nowrap",
};
