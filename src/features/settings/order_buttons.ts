import { makeAutoObservable } from "mobx";

type OrderButton = "print" | "excelCompare";

function isHidden(button: OrderButton) {
  try {
    return localStorage.getItem(`order.hide.${button}`) === "1";
  } catch {
    return false;
  }
}

class OrderButtons {
  print = isHidden("print");
  excelCompare = isHidden("excelCompare");

  constructor() {
    makeAutoObservable(this);
  }

  setHidden(button: OrderButton, hidden: boolean) {
    this[button] = hidden;
    try {
      localStorage.setItem(`order.hide.${button}`, hidden ? "1" : "0");
    } catch {
      // Если хранилище недоступно, настройка действует до перезагрузки.
    }
  }
}

export const hiddenOrderButtons = new OrderButtons();
