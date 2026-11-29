"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Edit, CheckCircle, X, Trash2 } from "lucide-react";

interface Order {
  order_id: string;
  order_number: string;
  status: string;
  payment_status: string;
  deliver_date: string | null;
  created_at: string;
  garment_type: string | null;
  remark: string | null;
  color_count: number | null;
  customers: {
    customer_id: string;
    name: string;
  };
  order_line_items: Array<{
    line_id: string;
    qty: number;
    design_id: string;
    designs: {
      design_id: string;
      design_name: string;
      version: number;
    };
  }>;
}

interface Customer {
  customer_id: string;
  name: string;
}

interface Design {
  design_id: string;
  design_name: string;
  version: number;
}

export default function OrderManagementPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [designs, setDesigns] = useState<Design[]>([]);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Pending" | "Confirmed">("all");
  
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editForm, setEditForm] = useState({
    customer_id: "",
    design_id: "",
    qty: "",
    deliver_date: "",
    garment_type: "",
    remark: "",
    color_count: "",
  });

  useEffect(() => {
    fetchOrders();
    fetchCustomers();
    fetchDesigns();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [orders, statusFilter]);

  async function fetchOrders() {
    try {
      const { data: ordersData, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (ordersData && ordersData.length > 0) {
        const ordersWithDetails = await Promise.all(
          ordersData.map(async (order: any) => {
            const { data: customer } = await supabase
              .from("customers")
              .select("customer_id, name")
              .eq("customer_id", order.customer_id)
              .single();

            const { data: lineItems } = await supabase
              .from("order_line_items")
              .select("*")
              .eq("order_id", order.order_id);

            const lineItemsWithDesigns = await Promise.all(
              (lineItems || []).map(async (item: any) => {
                const { data: design } = await supabase
                  .from("designs")
                  .select("*")
                  .eq("design_id", item.design_id)
                  .single();

                return {
                  line_id: item.line_id,
                  qty: item.qty,
                  design_id: item.design_id,
                  designs: design || { design_id: "", design_name: "Unknown", version: 1 },
                };
              })
            );

            return {
              order_id: order.order_id,
              order_number: order.order_number || "N/A",
              status: order.status,
              payment_status: order.payment_status,
              deliver_date: order.deliver_date,
              created_at: order.created_at,
              garment_type: order.garment_type,
              remark: order.remark,
              color_count: order.color_count,
              customers: customer || { customer_id: "", name: "Unknown" },
              order_line_items: lineItemsWithDesigns,
            };
          })
        );

        setOrders(ordersWithDetails);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
    }
  }

  async function fetchCustomers() {
    const { data } = await supabase
      .from("customers")
      .select("*")
      .order("name");
    if (data) setCustomers(data);
  }

  async function fetchDesigns() {
    const { data } = await supabase
      .from("designs")
      .select("*")
      .order("design_name");
    if (data) setDesigns(data);
  }

  function applyFilters() {
    let filtered = [...orders];

    if (statusFilter !== "all") {
      filtered = filtered.filter((order) => order.status === statusFilter);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((order) => {
        const orderNumberMatch = order.order_number?.toLowerCase().includes(query);
        const customerMatch = order.customers?.name?.toLowerCase().includes(query);
        const designMatch = order.order_line_items.some((item) =>
          item.designs?.design_name?.toLowerCase().includes(query)
        );
        return orderNumberMatch || customerMatch || designMatch;
      });
    }

    setFilteredOrders(filtered);
  }

  function startEditing(order: Order) {
    setEditingOrder(order);
    setEditForm({
      customer_id: order.customers.customer_id,
      design_id: order.order_line_items[0]?.design_id || "",
      qty: order.order_line_items[0]?.qty.toString() || "",
      deliver_date: order.deliver_date || "",
      garment_type: order.garment_type || "T-Shirt",
      remark: order.remark || "",
      color_count: order.color_count?.toString() || "1",
    });
  }

  async function handleUpdateOrder() {
    if (!editingOrder) return;

    if (!editForm.qty || parseInt(editForm.qty) <= 0) {
      alert("Please enter a valid quantity");
      return;
    }

    try {
      // Update order details
      const { error: orderError } = await supabase
        .from("orders")
        .update({
          customer_id: editForm.customer_id,
          deliver_date: editForm.deliver_date || null,
          garment_type: editForm.garment_type,
          remark: editForm.remark || null,
          color_count: parseInt(editForm.color_count) || 1,
        })
        .eq("order_id", editingOrder.order_id);

      if (orderError) {
        console.error("Order update error:", orderError);
        throw orderError;
      }

      // Fetch the actual line_id from database
      const { data: lineItems, error: fetchError } = await supabase
        .from("order_line_items")
        .select("line_id")
        .eq("order_id", editingOrder.order_id)
        .limit(1);

      if (fetchError) {
        console.error("Fetch line item error:", fetchError);
        throw fetchError;
      }

      if (lineItems && lineItems.length > 0) {
        const lineId = lineItems[0].line_id;
        
        // Update line item with new design and quantity
        const { error: lineError } = await supabase
          .from("order_line_items")
          .update({
            design_id: editForm.design_id,
            qty: parseInt(editForm.qty),
          })
          .eq("line_id", lineId);

        if (lineError) {
          console.error("Line item update error:", lineError);
          throw lineError;
        }
      }

      setEditingOrder(null);
      alert("Order updated successfully!");
      await fetchOrders();
    } catch (error) {
      console.error("Error updating order:", error);
      alert("Failed to update order. Check console for details.");
    }
  }

  async function handleDeleteOrder(order: Order) {
    const confirmMessage = `Are you sure you want to delete order ${order.order_number}?\n\nCustomer: ${order.customers.name}\nDesign: ${order.order_line_items.map(i => i.designs.design_name).join(", ")}\n\nThis action cannot be undone!`;
    
    if (!confirm(confirmMessage)) return;

    try {
      // Delete order line items first (foreign key constraint)
      const { error: lineItemsError } = await supabase
        .from("order_line_items")
        .delete()
        .eq("order_id", order.order_id);

      if (lineItemsError) throw lineItemsError;

      // Delete print logs
      const { error: printLogError } = await supabase
        .from("print_log")
        .delete()
        .eq("order_id", order.order_id);

      if (printLogError) throw printLogError;

      // Delete the order
      const { error: orderError } = await supabase
        .from("orders")
        .delete()
        .eq("order_id", order.order_id);

      if (orderError) throw orderError;

      await fetchOrders();
      alert("Order deleted successfully!");
    } catch (error) {
      console.error("Error deleting order:", error);
      alert("Failed to delete order");
    }
  }

  async function handleConfirmOrder(orderId: string) {
    if (!confirm("Confirm this order? It will be ready for production.")) return;

    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: "Confirmed" })
        .eq("order_id", orderId);

      if (error) throw error;

      await fetchOrders();
      alert("Order confirmed successfully!");
    } catch (error) {
      console.error("Error confirming order:", error);
      alert("Failed to confirm order");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Order Management</h1>
        <p className="text-gray-600 mt-1">Search, edit, and confirm orders</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Search & Filter</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Search
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search by order ID, customer or design..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        applyFilters();
                      }
                    }}
                    className="pl-10"
                  />
                </div>
                <Button onClick={applyFilters}>
                  <Search className="h-4 w-4 mr-2" />
                  Search
                </Button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
              >
                <option value="all">All Orders</option>
                <option value="Pending">Pending</option>
                <option value="Confirmed">Confirmed</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Order ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Design
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Qty
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Colors
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Garment
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                      No orders found
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.order_id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <span className="font-mono text-sm font-bold text-gray-900">
                          {order.order_number}
                        </span>
                        <p className="text-xs text-gray-500">
                          {new Date(order.created_at).toLocaleDateString()}
                        </p>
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
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {order.color_count || 1}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {order.garment_type || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 text-xs font-medium rounded ${
                          order.status === "Pending"
                            ? "bg-orange-100 text-orange-800"
                            : order.status === "Confirmed"
                            ? "bg-yellow-100 text-yellow-800"
                            : order.status === "Production"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-green-100 text-green-800"
                        }`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => startEditing(order)}
                            title="Edit Order"
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          {order.status === "Pending" && (
                            <Button
                              size="sm"
                              onClick={() => handleConfirmOrder(order.order_id)}
                              title="Confirm Order"
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteOrder(order)}
                            className="text-red-600 hover:text-red-700 hover:border-red-600"
                            title="Delete Order"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {editingOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">Edit Order</h2>
                <p className="text-sm text-gray-600">Order ID: {editingOrder.order_number}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditingOrder(null)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Customer *
                </label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={editForm.customer_id}
                  onChange={(e) =>
                    setEditForm({ ...editForm, customer_id: e.target.value })
                  }
                >
                  {customers.map((customer) => (
                    <option key={customer.customer_id} value={customer.customer_id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Design *
                </label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={editForm.design_id}
                  onChange={(e) =>
                    setEditForm({ ...editForm, design_id: e.target.value })
                  }
                >
                  {designs.map((design) => (
                    <option key={design.design_id} value={design.design_id}>
                      {design.design_name} v{design.version}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Quantity *
                </label>
                <Input
                  type="number"
                  min="1"
                  value={editForm.qty}
                  onChange={(e) =>
                    setEditForm({ ...editForm, qty: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Color Count *
                </label>
                <Input
                  type="number"
                  min="1"
                  value={editForm.color_count}
                  onChange={(e) =>
                    setEditForm({ ...editForm, color_count: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Delivery Date (Optional)
                </label>
                <Input
                  type="date"
                  value={editForm.deliver_date}
                  onChange={(e) =>
                    setEditForm({ ...editForm, deliver_date: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Garment Type
                </label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={editForm.garment_type}
                  onChange={(e) =>
                    setEditForm({ ...editForm, garment_type: e.target.value })
                  }
                >
                  <option value="T-Shirt">T-Shirt</option>
                  <option value="Polo">Polo</option>
                  <option value="Hoodie">Hoodie</option>
                  <option value="Tank Top">Tank Top</option>
                  <option value="Long Sleeve">Long Sleeve</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Remark (Optional)
                </label>
                <Input
                  placeholder="Special instructions or notes..."
                  value={editForm.remark}
                  onChange={(e) =>
                    setEditForm({ ...editForm, remark: e.target.value })
                  }
                />
              </div>

              <div className="flex gap-2">
                <Button onClick={handleUpdateOrder} className="flex-1">
                  Update Order
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setEditingOrder(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}