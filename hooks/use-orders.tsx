import { GetQuery } from "@/lib/queries";
import type { Order } from "@/lib/types";

export const useOrders = () => {
  const {
    data: orders = [],
    isLoading,
    error,
  } = GetQuery("getOrders", {}, true, null, Infinity) as {
    data: Order[];
    isLoading: boolean;
    error: any;
  };

  return {
    orders,
    isLoading,
    error,
  };
};
