import type { PaintComponentViewModel } from "../paint_components/paint_components_db_model";

export function findThinnerPrice(
  components: Pick<PaintComponentViewModel, "privateNumber" | "costPrice">[],
) {
  for (const name of ["растворитель", "разбавитель"]) {
    for (const { privateNumber, costPrice } of components) {
      if (privateNumber?.trim().toLowerCase() === name &&
          costPrice != null && Number.isFinite(costPrice) && costPrice > 0) {
        return costPrice;
      }
    }
  }
  return null;
}

export function calculateThinnerCost(
  consistency?: string | null,
  weight?: number | null,
  price?: number | null,
) {
  if (consistency !== "Готовая" || !weight || weight <= 0) return 0;
  if (price == null) return undefined;
  return Math.round(weight * price * 100) / 100;
}
