"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Eye, EyeOff } from "lucide-react";

interface Order {
  order_id: string;
  order_number: string;
  status: string;
  deliver_date: string | null;
  created_at: string;
  garment_type: string | null;
  remark: string | null;
  color_count: number | null;
  customers: {
    name: string;
  };
  order_line_items: Array<{
    qty: number;
    designs: {
      design_name: string;
      version: number;
    };
  }>;
  print_log: Array<{
    action_stage: string;
    timestamp: string;
  }>;
}

const STAGES = [
  "Design Confirm",
  "Stock In",
  "Frame",
  "Print",
  "Repackage",
];

export default function PrintLogPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [showReady, setShowReady] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
  fetchOrders();
  
  // Set up interval to refresh every 30 seconds
  const interval = setInterval(() => {
    fetchOrders();
  }, 30000);
  
  // Cleanup interval on unmount
  return () => clearInterval(interval);
}, []);

  async function fetchOrders() {
    try {
      const { data: ordersData, error } = await supabase
        .from("orders")
        .select("*")
        .neq("status", "Pending")
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (ordersData) {
        const ordersWithDetails = await Promise.all(
          ordersData.map(async (order: any) => {
            const { data: customer } = await supabase
              .from("customers")
              .select("name")
              .eq("customer_id", order.customer_id)
              .single();

            const { data: lineItems } = await supabase
              .from("order_line_items")
              .select("qty, design_id")
              .eq("order_id", order.order_id);

            const lineItemsWithDesigns = await Promise.all(
              (lineItems || []).map(async (item: any) => {
                const { data: design } = await supabase
                  .from("designs")
                  .select("design_name, version")
                  .eq("design_id", item.design_id)
                  .single();

                return {
                  qty: item.qty,
                  designs: design || { design_name: "Unknown", version: 1 },
                };
              })
            );

            const { data: printLogs } = await supabase
              .from("print_log")
              .select("action_stage, timestamp")
              .eq("order_id", order.order_id)
              .order("timestamp", { ascending: true });

            return {
              order_id: order.order_id,
              order_number: order.order_number || "N/A",
              status: order.status,
              deliver_date: order.deliver_date,
              created_at: order.created_at,
              garment_type: order.garment_type,
              remark: order.remark,
              color_count: order.color_count,
              customers: customer || { name: "Unknown" },
              order_line_items: lineItemsWithDesigns,
              print_log: printLogs || [],
            };
          })
        );

        setOrders(ordersWithDetails);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleStageComplete(orderId: string, stage: string) {
    try {
      // Add log entry
      const { error: logError } = await supabase
        .from("print_log")
        .insert([
          {
            order_id: orderId,
            action_stage: stage,
            timestamp: new Date().toISOString(),
          },
        ]);

      if (logError) {
        console.error("Log error:", logError);
        throw logError;
      }

      // Update order status to this stage
      const { error: orderError } = await supabase
        .from("orders")
        .update({ status: stage })
        .eq("order_id", orderId);

      if (orderError) {
        console.error("Order error:", orderError);
        throw orderError;
      }

      // Check if all stages are complete
      const currentOrder = orders.find((o) => o.order_id === orderId);
      if (currentOrder) {
        const completedStages = [...currentOrder.print_log.map((l) => l.action_stage), stage];
        const allStagesComplete = STAGES.every((s) => completedStages.includes(s));

        if (allStagesComplete) {
          const { error: readyError } = await supabase
            .from("orders")
            .update({ status: "Ready" })
            .eq("order_id", orderId);

          if (readyError) {
            console.error("Ready error:", readyError);
            throw readyError;
          }
        }
      }

      await fetchOrders();
      alert(`${stage} completed successfully!`);
    } catch (error) {
      console.error("Error updating stage:", error);
      alert("Failed to update stage. Check console for details.");
    }
  }

  function isStageComplete(order: Order, stage: string): boolean {
    return order.print_log.some((log) => log.action_stage === stage);
  }

  function getNextStage(order: Order): string | null {
    // If status is "Confirmed" or "Production", start from first stage
    if (order.status === "Confirmed" || order.status === "Production") {
      return STAGES[0];
    }

    // Find the first incomplete stage
    for (const stage of STAGES) {
      if (!isStageComplete(order, stage)) {
        return stage;
      }
    }
    return null;
  }

  const filteredOrders = showReady
    ? orders
    : orders.filter((order) => order.status !== "Ready");

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Loading print log...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Print Log</h1>
          <p className="text-gray-600 mt-1">Track production progress</p>
        </div>
        <Button
          variant="outline"
          onClick={() => setShowReady(!showReady)}
        >
          {showReady ? (
            <>
              <EyeOff className="h-4 w-4 mr-2" />
              Hide Ready Orders
            </>
          ) : (
            <>
              <Eye className="h-4 w-4 mr-2" />
              Show Ready Orders
            </>
          )}
        </Button>
      </div>

      {/* Stage Legend - Always visible */}
      <Card className="bg-blue-50">
        <CardContent className="p-4">
          <div className="flex items-center gap-6 text-sm">
            <span className="font-bold text-gray-700">Production Stages:</span>
            {STAGES.map((stage, idx) => (
              <div key={stage} className="flex items-center gap-2">
                <span className="font-medium text-gray-900">{idx + 1}. {stage}</span>
                {idx < STAGES.length - 1 && <span className="text-gray-400">→</span>}
              </div>
            ))}
            <span className="font-medium text-green-600">→ Ready</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    Order ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    Customer
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    Design
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    Qty
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    1.<br/>Design<br/>Confirm
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    2.<br/>Stock<br/>In
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    3.<br/>Frame
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    4.<br/>Print
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    5.<br/>Repackage
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-gray-500">
                      No orders in production
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const nextStage = getNextStage(order);
                    
                    return (
                      <tr key={order.order_id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <span className="font-mono text-sm font-bold text-gray-900">
                            {order.order_number}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-bold text-blue-600">
                            {order.customers.name}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-bold text-purple-600">
                            {order.order_line_items.map((item, idx) => (
                              <span key={idx}>
                                {item.designs.design_name} v{item.designs.version}
                                {idx < order.order_line_items.length - 1 && ", "}
                              </span>
                            ))}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {order.order_line_items.reduce((sum, item) => sum + item.qty, 0)} pcs
                        </td>

                        {/* Stage Checkboxes */}
                        {STAGES.map((stage) => {
                          const isComplete = isStageComplete(order, stage);
                          const isNext = stage === nextStage;
                          
                          return (
                            <td key={stage} className="px-4 py-3 text-center">
                              {isComplete ? (
                                <div className="flex flex-col items-center">
                                  <CheckCircle className="h-6 w-6 text-green-600" />
                                  <span className="text-xs text-gray-500 mt-1">
                                    {order.print_log.find(l => l.action_stage === stage)?.timestamp
                                      ? new Date(order.print_log.find(l => l.action_stage === stage)!.timestamp).toLocaleDateString()
                                      : ""}
                                  </span>
                                </div>
                              ) : isNext ? (
                                <Button
                                  size="sm"
                                  onClick={() => handleStageComplete(order.order_id, stage)}
                                  className="h-8 w-20"
                                >
                                  Complete
                                </Button>
                              ) : (
                                <div className="h-6 w-6 border-2 border-gray-300 rounded-full mx-auto"></div>
                              )}
                            </td>
                          );
                        })}

                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap ${
                            order.status === "Ready"
                              ? "bg-green-100 text-green-800"
                              : order.status === "Repackage"
                              ? "bg-purple-100 text-purple-800"
                              : order.status === "Print"
                              ? "bg-blue-100 text-blue-800"
                              : order.status === "Frame"
                              ? "bg-indigo-100 text-indigo-800"
                              : order.status === "Stock In"
                              ? "bg-teal-100 text-teal-800"
                              : order.status === "Design Confirm"
                              ? "bg-cyan-100 text-cyan-800"
                              : "bg-yellow-100 text-yellow-800"
                          }`}>
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}