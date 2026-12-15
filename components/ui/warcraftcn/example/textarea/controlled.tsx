"use client";

import { useState } from "react";
import { Textarea } from "../../textarea";

export function Orders() {
  const [orders, setOrders] = useState("Hold the eastern pass.");
  return (
    <div className="grid gap-2">
      <label htmlFor="orders">Orders</label>
      <Textarea
        aria-describedby="orders-count"
        id="orders"
        maxLength={500}
        onChange={(event) => setOrders(event.target.value)}
        value={orders}
      />
      <span className="text-sm tabular-nums" id="orders-count">
        {orders.length} / 500
      </span>
    </div>
  );
}
