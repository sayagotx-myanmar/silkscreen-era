"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, ShoppingCart, Package, AlertCircle, X, Eye } from "lucide-react";

interface DashboardStats {
  activeOrders: number;
  pendingOrders: number;
  lowInkStock: number;
}

interface Order {
  order_id: string;
  status: string;
  deliver_date: string | null;
  created_at: string;
  garment_type: string | null;
  remark: string | null;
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
}

interface LowInkItem {
  ink_id: string;
  color_name: string;
  manual_stock_level: number;
  alert_limit: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    activeOrders: 0,
    pendingOrders: 0,
    lowInkStock: 0,
  });
  const [lowInkItems, setLowInkItems] = useState<LowInkItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [showActiveOrders, setShowActiveOrders] = useState(false);
  const [showPendingOrders, setShowPendingOrders] = useState(false);
  const [showLowStock, setShowLowStock] = useState(false);
  const [showTodoList, setShowTodoList] = useState(false);

  // Data for modals
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [pendingOrders, setPendingOrders] = useState<Order[]>([]);
  const [todoOrders, setTodoOrders] = useState<Order[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  async function fetchDashboardData() {
    try {
      // Active orders (Confirmed + Production)
      const { count: activeCount, error: activeError } = await supabase
        .from("orders")
        .select("*", { count: "exact", head: true })
        .in("status", ["Confirmed", "Production"]);

      if (activeError) throw activeError;

      // Pending orders count
      const { count: pendingCount, error: pendingError } = await supabase
        .from("orders")
        .select("*", { count: "exact", head: true })
        .eq("status", "Pending");

      if (pendingError) throw pendingError;

      // Low ink stock
      const { data: inkData, error: inkError } = await supabase
        .from("ink_inventory")
        .select("*");

      if (inkError) throw inkError;

      const lowInk = inkData?.filter(
        (item) => item.manual_stock_level < item.alert_limit
      ) || [];

      setStats({
        activeOrders: activeCount || 0,
        pendingOrders: pendingCount || 0,
        lowInkStock: lowInk.length,
      });

      setLowInkItems(lowInk);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  }

  async function loadActiveOrders() {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        customers (name),
        order_line_items (qty, designs (design_name, version))
      `)
      .in("status", ["Confirmed", "Production"])
      .order("created_at", { ascending: false });

    if (!error && data) {
      setActiveOrders(data);
      setShowActiveOrders(true);
    }
  }

  async function loadPendingOrders() {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        customers (name),
        order_line_items (qty, designs (design_name, version))
      `)
      .eq("status", "Pending")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setPendingOrders(data);
      setShowPendingOrders(true);
    }
  }

  async function loadTodoList() {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        customers (name),
        order_line_items (qty, designs (design_name, version))
      `)
      .not("status", "eq", "Ready")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setTodoOrders(data);
      setShowTodoList(true);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">Welcome to your ERP overview</p>
      </div>

      {/* Stats Cards - Clickable */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card
          className="cursor-pointer hover:shadow-lg transition-shadow"
          onClick={loadActiveOrders}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Active Orders
            </CardTitle>
            <CheckCircle className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.activeOrders}</div>
            <p className="text-xs text-gray-500 mt-1">
              Confirmed & In Production
            </p>
            <p className="text-xs text-blue-600 mt-2 flex items-center gap-1">
              <Eye className="h-3 w-3" />
              Click to view details
            </p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:shadow-lg transition-shadow"
          onClick={loadPendingOrders}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Pending Orders
            </CardTitle>
            <ShoppingCart className="h-5 w-5 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.pendingOrders}</div>
            <p className="text-xs text-gray-500 mt-1">Awaiting confirmation</p>
            <p className="text-xs text-blue-600 mt-2 flex items-center gap-1">
              <Eye className="h-3 w-3" />
              Click to view details
            </p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => setShowLowStock(true)}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Low Ink Stock
            </CardTitle>
            <Package className="h-5 w-5 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.lowInkStock}</div>
            <p className="text-xs text-gray-500 mt-1">Below alert limit</p>
            <p className="text-xs text-blue-600 mt-2 flex items-center gap-1">
              <Eye className="h-3 w-3" />
              Click to view details
            </p>
          </CardContent>
        </Card>
      </div>

      {/* To-Do Tasks - Clickable */}
      <Card
        className="cursor-pointer hover:shadow-lg transition-shadow"
        onClick={loadTodoList}
      >
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>To-Do Tasks</CardTitle>
          <Button size="sm" variant="outline">
            View All
          </Button>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">
            Click to view all active and pending orders (excluding completed)
          </p>
        </CardContent>
      </Card>

      {/* Active Orders Modal */}
      {showActiveOrders && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold">Active Orders</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowActiveOrders(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="overflow-y-auto p-6 space-y-4">
              {activeOrders.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No active orders</p>
              ) : (
                activeOrders.map((order) => (
                  <Card key={order.order_id}>
                    <CardContent className="pt-6">
                      <div className="flex justify-between items-start">
                        <div className="space-y-2">
                          <p className="font-bold text-lg">{order.customers.name}</p>
                          <p className="text-sm">
                            {order.order_line_items.map((item, idx) => (
                              <span key={idx}>
                                {item.designs.design_name} v{item.designs.version} ({item.qty} pcs)
                                {idx < order.order_line_items.length - 1 && ", "}
                              </span>
                            ))}
                          </p>
                          {order.garment_type && (
                            <p className="text-sm text-gray-600">Garment: {order.garment_type}</p>
                          )}
                          {order.deliver_date && (
                            <p className="text-sm text-gray-600">
                              Deliver: {new Date(order.deliver_date).toLocaleDateString()}
                            </p>
                          )}
                          {order.remark && (
                            <p className="text-sm text-gray-600">Remark: {order.remark}</p>
                          )}
                        </div>
                        <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                          order.status === "Production"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}>
                          {order.status}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pending Orders Modal */}
      {showPendingOrders && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold">Pending Orders</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPendingOrders(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="overflow-y-auto p-6 space-y-4">
              {pendingOrders.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No pending orders</p>
              ) : (
                pendingOrders.map((order) => (
                  <Card key={order.order_id}>
                    <CardContent className="pt-6">
                      <div className="flex justify-between items-start">
                        <div className="space-y-2">
                          <p className="font-bold text-lg">{order.customers.name}</p>
                          <p className="text-sm">
                            {order.order_line_items.map((item, idx) => (
                              <span key={idx}>
                                {item.designs.design_name} v{item.designs.version} ({item.qty} pcs)
                                {idx < order.order_line_items.length - 1 && ", "}
                              </span>
                            ))}
                          </p>
                          {order.garment_type && (
                            <p className="text-sm text-gray-600">Garment: {order.garment_type}</p>
                          )}
                          {order.deliver_date && (
                            <p className="text-sm text-gray-600">
                              Deliver: {new Date(order.deliver_date).toLocaleDateString()}
                            </p>
                          )}
                          {order.remark && (
                            <p className="text-sm text-gray-600">Remark: {order.remark}</p>
                          )}
                        </div>
                        <span className="px-3 py-1 text-xs font-medium rounded-full bg-orange-100 text-orange-800">
                          Pending
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Low Stock Modal */}
      {showLowStock && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold text-red-700">Low Ink Stock Alerts</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowLowStock(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="overflow-y-auto p-6 space-y-3">
              {lowInkItems.length === 0 ? (
                <p className="text-gray-500 text-center py-8">All ink levels are good!</p>
              ) : (
                lowInkItems.map((item) => (
                  <div
                    key={item.ink_id}
                    className="flex items-center justify-between p-4 bg-red-50 rounded-md border border-red-200"
                  >
                    <div>
                      <p className="font-bold text-red-900">{item.color_name}</p>
                      <p className="text-sm text-red-700">
                        Current: {item.manual_stock_level} | Alert at: {item.alert_limit}
                      </p>
                    </div>
                    <Package className="h-6 w-6 text-red-600" />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Todo List Modal */}
      {showTodoList && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold">To-Do Tasks (All Active & Pending Orders)</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTodoList(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="overflow-y-auto p-6 space-y-4">
              {todoOrders.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No tasks to do!</p>
              ) : (
                todoOrders.map((order) => (
                  <Card key={order.order_id}>
                    <CardContent className="pt-6">
                      <div className="flex justify-between items-start">
                        <div className="space-y-2">
                          <p className="font-bold text-lg">{order.customers.name}</p>
                          <p className="text-sm">
                            {order.order_line_items.map((item, idx) => (
                              <span key={idx}>
                                {item.designs.design_name} v{item.designs.version} ({item.qty} pcs)
                                {idx < order.order_line_items.length - 1 && ", "}
                              </span>
                            ))}
                          </p>
                          {order.garment_type && (
                            <p className="text-sm text-gray-600">Garment: {order.garment_type}</p>
                          )}
                          {order.deliver_date && (
                            <p className="text-sm text-gray-600">
                              Deliver: {new Date(order.deliver_date).toLocaleDateString()}
                            </p>
                          )}
                          {order.remark && (
                            <p className="text-sm text-gray-600">Remark: {order.remark}</p>
                          )}
                          <p className="text-xs text-gray-500">
                            Created: {new Date(order.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                          order.status === "Production"
                            ? "bg-blue-100 text-blue-800"
                            : order.status === "Pending"
                            ? "bg-orange-100 text-orange-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}>
                          {order.status}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}