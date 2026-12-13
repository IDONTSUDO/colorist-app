import { useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import {
  Alert, Autocomplete, Button, Dialog, DialogActions, DialogContent,
  DialogTitle, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField,
} from "@mui/material";
import { parseExcelOrders, type ExcelSheetResult } from "../orders/excel_import/excel_order_parser";
import { compareRecipe } from "./compare_recipe";
import type { OrderStore } from "./order_store";

function label({ sheetName, order }: ExcelSheetResult) {
  return [sheetName, order?.clientName, order?.auto, order?.codePaint].filter(Boolean).join(" · ");
}

export const ExcelCompare = observer(({ store }: { store: OrderStore }) => {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sheets, setSheets] = useState<ExcelSheetResult[]>([]);
  const [sheet, select] = useState<ExcelSheetResult | null>(null);

  async function read(file: File) {
    setFileName(file.name);
    setLoading(true);
    setError("");
    setSheets([]);
    select(null);
    try {
      const results = await parseExcelOrders(await file.arrayBuffer());
      if (!results.length) throw new Error("В книге не найдено листов.");
      setSheets(results);
      if (results.length === 1) select(results[0]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось открыть книгу Excel.");
    } finally {
      setLoading(false);
    }
  }

  const differences = sheet?.order
    ? compareRecipe(sheet.order, store.componentsAddInRecept, store.weightContainers)
    : [];
  return <>
    <button type="button" disabled={loading} style={{
      marginLeft: 10, padding: "10px 18px", borderRadius: 8, fontSize: 14,
      fontWeight: 500, cursor: "pointer", border: "none", whiteSpace: "nowrap",
      background: "var(--bg-rgb-240-242-245)", color: "var(--tx-rgb-74-85-104)",
    }} onClick={() => input.current?.click()}>
      сравнить с Excel
    </button>
    <input ref={input} hidden type="file" accept=".xlsx"
        onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(file);
        }} />
    <Dialog onKeyDown={e => e.stopPropagation()} open={!!fileName} fullWidth maxWidth="sm" onClose={() => setFileName("")}>
      <DialogTitle>Сравнение рецепта с Excel</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <strong style={{ overflowWrap: "anywhere" }}>{fileName}</strong>
          {loading && <div role="status">Читаем листы…</div>}
          {error && <Alert severity="error">{error}</Alert>}
          {sheets.length > 0 && <Autocomplete
            options={sheets} value={sheet} getOptionLabel={label}
            onChange={(_, value) => select(value)}
            noOptionsText="Лист не найден"
            renderInput={params => <TextField {...params}
              label={`Выберите лист (всего ${sheets.length})`}
              placeholder="Номер листа, клиент, автомобиль или код краски" />}
          />}
          {sheet?.error && <Alert severity="error">Лист {sheet.sheetName} — {sheet.error}</Alert>}
          {sheet?.order && <>
            <div>Сверяем номера компонентов, стандарт, вес тары и данные отпылов
              (вес компонентов, остаток с тарой, добавки и общий вес слива).
              Точность — 0,01 г. Рецепт останется без изменений.</div>
            {differences.length === 0
              ? <Alert severity="success">Все проверенные значения совпадают.</Alert>
              : <>
                <Alert severity="warning">Расхождений — {differences.length}.
                  Сначала проверьте исходные значения и добавки. Они влияют на вес компонентов в следующих отпылах.</Alert>
                <Table size="small">
                  <TableHead><TableRow>
                    <TableCell>Что отличается</TableCell>
                    <TableCell align="right">Excel</TableCell>
                    <TableCell align="right">В программе</TableCell>
                  </TableRow></TableHead>
                  <TableBody>{differences.map(({ field, excel, app }) =>
                    <TableRow key={field}>
                      <TableCell>{field}</TableCell>
                      <TableCell align="right">{excel}</TableCell>
                      <TableCell align="right"><strong>{app}</strong></TableCell>
                    </TableRow>
                  )}</TableBody>
                </Table>
              </>}
          </>}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={() => setFileName("")}>Закрыть</Button></DialogActions>
    </Dialog>
  </>;
});
