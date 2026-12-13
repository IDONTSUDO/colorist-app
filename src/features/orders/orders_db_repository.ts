import type { IPagination } from "../../core/model/pagination";
import type { ClassConstructor } from "class-transformer";
import { CrudIndexedDbRepository } from "../../core/repository/indexed_db_repository";
import { OrderViewModel } from "./orders_db_model";
import type { ReportsViewModel } from "../reports/reports_db_model";
import { OrderHistoryDbRepository } from "../order/order_history_db_repository";

export class OrdersDbRepository extends CrudIndexedDbRepository<OrderViewModel> {
    entity: ClassConstructor<OrderViewModel> = OrderViewModel;

    async getOrderedPage(
        page: number,
        newestFirst: boolean,
        matches?: (order: OrderViewModel) => boolean,
    ): Promise<IPagination<OrderViewModel>> {
        const table = this.db.getRepository(this.entity);
        const size = 25;
        return table.db.transaction("r", table, async () => {
            const count = await table.count();
            const dated = await table.orderBy("createdAt").count();
            // Индекс пропускает записи без даты. Старые базы используют orderCreate.
            const index = dated === count ? "createdAt" : "orderCreate";
            if (dated !== count && (dated > 0 || await table.orderBy(index).count() !== count)) {
                // Смешанные версии записей нельзя упорядочить одним индексом.
                const rows = await (matches ? table.filter(matches) : table.toCollection()).toArray();
                rows.sort((a, b) => (newestFirst ? -1 : 1) * (
                    (orderDate(a) ?? 0) - (orderDate(b) ?? 0) || (a.id ?? 0) - (b.id ?? 0)
                ));
                const totalPages = Math.ceil(rows.length / size);
                const currentPage = Math.min(page, totalPages || 1);
                return { currentPage, totalPages, totalCount: rows.length,
                    data: rows.slice((currentPage - 1) * size, currentPage * size) };
            }
            const query = table.orderBy(index);
            if (newestFirst) query.reverse();
            if (matches) query.filter(matches);
            const totalCount = matches ? await query.clone().count() : count;
            const totalPages = Math.ceil(totalCount / size);
            const currentPage = Math.min(page, totalPages || 1);
            const data = await query.offset((currentPage - 1) * size).limit(size).toArray();
            return { data, currentPage, totalPages, totalCount };
        });
    }

    // при удалении заказа удаляем и его историю изменений
    private deleteOrderOnly: CrudIndexedDbRepository<OrderViewModel>["deleteModel"] = this.deleteModel;
    deleteModel: CrudIndexedDbRepository<OrderViewModel>["deleteModel"] = async (id: number) => {
        await new OrderHistoryDbRepository().delete(id);
        return this.deleteOrderOnly(id);
    };
    getOrdersByPeriod = async (viewModel: ReportsViewModel): Promise<OrderViewModel[]> => {
        const repo = this.db.getRepository(this.entity);

        // 1. Создаем базовую коллекцию. 
        // Если есть даты — берем диапазон. Если нет — берем вообще все документы.
        let collection = (viewModel.startDate && viewModel.endDate)
            ? repo.where('createdAt').between(
                viewModel.startDate.getTime(),
                viewModel.endDate.getTime(),
                true,
                true
            )
            : repo.toCollection(); // превращаем в коллекцию для дальнейшей фильтрации

        // 2. Накладываем дополнительные фильтры через функцию .filter()
        collection = collection.filter((order: any) => {
            if (viewModel.auto && order.auto !== viewModel.auto) {
                return false;
            }
            if (viewModel.clientId && order.client !== viewModel.clientId) {
                return false;
            }
            return true;
        });

        // 3. Выполняем запрос к IndexedDB
        return await collection.toArray();
    }

    // Заказы за период [from, to] включительно, от новых к старым.
    // Дата заказа: createdAt, у старых записей — orderCreate.
    getOrdersInPeriod = async (from: Date, to: Date, clientId?: number): Promise<OrderViewModel[]> => {
        const start = new Date(from);
        start.setHours(0, 0, 0, 0);
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        const repo = this.db.getRepository(this.entity);
        const collection = clientId === undefined
            ? repo.toCollection()
            : repo.where('client').equals(clientId);
        const orders = await collection
            .filter((order: OrderViewModel) => {
                const ts = orderDate(order);
                return ts >= start.getTime() && ts <= end.getTime();
            })
            .toArray();
        return orders.sort((a, b) => orderDate(b) - orderDate(a));
    }

    // Заказы, переведённые в «Готов» за период [from, to] включительно,
    // от новых к старым. readyAt без индекса — фильтруем перебором.
    getOrdersReadyInPeriod = async (from: Date, to: Date): Promise<OrderViewModel[]> => {
        const start = new Date(from);
        start.setHours(0, 0, 0, 0);
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        const orders = await this.db
            .getRepository(this.entity)
            .toCollection()
            .filter((order: OrderViewModel) =>
                !!order.readyAt &&
                order.readyAt >= start.getTime() &&
                order.readyAt <= end.getTime())
            .toArray();
        return orders.sort((a, b) => (b.readyAt ?? 0) - (a.readyAt ?? 0));
    }
}

export const orderDate = (order: OrderViewModel) => order.createdAt ?? order.orderCreate;
