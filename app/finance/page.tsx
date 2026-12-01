"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TrendingUp, TrendingDown, DollarSign, FileText, Printer, X, Edit, Save } from "lucide-react";

interface Order {
  order_id: string;
  order_number: string;
  status: string;
  payment_status: string;
  unit_price: number | null;
  frame_charges: number | null;
  deliver_date: string | null;
  created_at: string;
  garment_type: string | null;
  remark: string | null;
  color_count: number | null;
  customers: {
    customer_id: string;
    name: string;
    contact_info: string;
  };
  order_line_items: Array<{
    qty: number;
    designs: {
      design_name: string;
      version: number;
    };
  }>;
}

interface Invoice {
  invoice_id: string;
  invoice_number: string;
  amount: number;
  invoice_date: string;
  customer_id: string;
  customers: {
    name: string;
    contact_info: string;
  };
  invoice_items: Array<{
    order_id: string;
    orders: Order;
  }>;
}

interface Customer {
  customer_id: string;
  name: string;
}

export default function FinancePage() {
  const [activeTab, setActiveTab] = useState<"orders" | "invoices">("orders");
  
  const [orders, setOrders] = useState<Order[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  
  const [customerFilter, setCustomerFilter] = useState("");
  const [dateFromFilter, setDateFromFilter] = useState("");
  const [dateToFilter, setDateToFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<"all" | "Unpaid" | "Paid">("all");

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [selectedOrders, setSelectedOrders] = useState<Order[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [showPrintInvoice, setShowPrintInvoice] = useState<Invoice | null>(null);

  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editUnitPrice, setEditUnitPrice] = useState("");
  const [editFrameCharges, setEditFrameCharges] = useState("");

  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);
  const [totalUnpaid, setTotalUnpaid] = useState(0);

  useEffect(() => {
    fetchOrders();
    fetchCustomers();
    fetchInvoices();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [orders, customerFilter, dateFromFilter, dateToFilter, paymentStatusFilter]);

  useEffect(() => {
    calculateTotals();
  }, [filteredOrders]);

  const getOrderTotal = (order: Order) => {
    const totalQty = order.order_line_items.reduce((sum, item) => sum + item.qty, 0);
    const totalPrice = (order.unit_price || 0) * totalQty;
    return totalPrice + (order.frame_charges || 0);
  };

  async function fetchOrders() {
    try {
      const { data: ordersData, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (ordersData) {
        const ordersWithDetails = await Promise.all(
          ordersData.map(async (order: any) => {
            const { data: customer } = await supabase
              .from("customers")
              .select("customer_id, name, contact_info")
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

            return {
              ...order,
              customers: customer || { customer_id: "", name: "Unknown", contact_info: "" },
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
      .select("customer_id, name")
      .order("name");

    if (data) setCustomers(data);
  }

  async function fetchInvoices() {
    const { data, error } = await supabase
      .from("invoices")
      .select(`
        *,
        customers (name, contact_info),
        invoice_items (
          order_id,
          orders (
            *,
            customers (name),
            order_line_items (qty, designs (design_name, version))
          )
        )
      `)
      .order("invoice_date", { ascending: false });

    if (!error && data) {
      setInvoices(data);
    }
  }

  function applyFilters() {
    let filtered = [...orders];

    if (customerFilter) {
      filtered = filtered.filter((order) => order.customers.customer_id === customerFilter);
    }

    if (dateFromFilter) {
      filtered = filtered.filter((order) => order.created_at >= dateFromFilter);
    }
    if (dateToFilter) {
      filtered = filtered.filter((order) => order.created_at <= dateToFilter + "T23:59:59");
    }

    if (paymentStatusFilter !== "all") {
      filtered = filtered.filter((order) => order.payment_status === paymentStatusFilter);
    }

    setFilteredOrders(filtered);
  }

  function calculateTotals() {
    const revenue = filteredOrders.reduce((sum, order) => {
      return sum + getOrderTotal(order);
    }, 0);
    
    const paid = filteredOrders
      .filter((order) => order.payment_status === "Paid")
      .reduce((sum, order) => {
        return sum + getOrderTotal(order);
      }, 0);
    
    const unpaid = filteredOrders
      .filter((order) => order.payment_status === "Unpaid")
      .reduce((sum, order) => {
        return sum + getOrderTotal(order);
      }, 0);

    setTotalRevenue(revenue);
    setTotalPaid(paid);
    setTotalUnpaid(unpaid);
  }

  function toggleOrderSelection(order: Order) {
    const isSelected = selectedOrders.find((o) => o.order_id === order.order_id);
    
    if (isSelected) {
      setSelectedOrders(selectedOrders.filter((o) => o.order_id !== order.order_id));
    } else {
      if (selectedOrders.length > 0 && selectedOrders[0].customers.customer_id !== order.customers.customer_id) {
        alert("All orders must be from the same customer");
        return;
      }
      setSelectedOrders([...selectedOrders, order]);
      setSelectedCustomerId(order.customers.customer_id);
    }
  }

  function openInvoiceForm() {
    if (selectedOrders.length === 0) {
      alert("Please select at least one unpaid order");
      return;
    }
    setShowInvoiceForm(true);
  }

  async function handleGenerateInvoice() {
    if (selectedOrders.length === 0) {
      alert("Please select at least one order");
      return;
    }

    const ordersWithoutPrice = selectedOrders.filter((o) => !o.unit_price || o.unit_price <= 0);
    if (ordersWithoutPrice.length > 0) {
      alert("All selected orders must have a unit price set");
      return;
    }

    try {
      const totalAmount = selectedOrders.reduce((sum, order) => {
        return sum + getOrderTotal(order);
      }, 0);

      const invoiceNumber = `INV-${Date.now()}`;

      const { data: invoice, error: invoiceError } = await supabase
        .from("invoices")
        .insert([
          {
            invoice_number: invoiceNumber,
            customer_id: selectedCustomerId,
            amount: totalAmount,
            invoice_date: new Date().toISOString().split("T")[0],
          },
        ])
        .select()
        .single();

      if (invoiceError) throw invoiceError;

      const invoiceItems = selectedOrders.map((order) => ({
        invoice_id: invoice.invoice_id,
        order_id: order.order_id,
      }));

      const { error: itemsError } = await supabase
        .from("invoice_items")
        .insert(invoiceItems);

      if (itemsError) throw itemsError;

      const orderIds = selectedOrders.map((o) => o.order_id);
      const { error: orderError } = await supabase
        .from("orders")
        .update({ payment_status: "Paid" })
        .in("order_id", orderIds);

      if (orderError) throw orderError;

      await fetchOrders();
      await fetchInvoices();

      setShowInvoiceForm(false);
      setSelectedOrders([]);
      setSelectedCustomerId("");

      alert("Invoice generated successfully!");
      
      const { data: createdInvoice } = await supabase
        .from("invoices")
        .select(`
          *,
          customers (name, contact_info),
          invoice_items (
            order_id,
            orders (
              *,
              customers (name),
              order_line_items (qty, designs (design_name, version))
            )
          )
        `)
        .eq("invoice_id", invoice.invoice_id)
        .single();

      if (createdInvoice) {
        setShowPrintInvoice(createdInvoice);
      }
    } catch (error) {
      console.error("Error generating invoice:", error);
      alert("Failed to generate invoice");
    }
  }

  function startEditingOrder(order: Order) {
    setEditingOrderId(order.order_id);
    setEditUnitPrice(order.unit_price?.toString() || "");
    setEditFrameCharges(order.frame_charges?.toString() || "0");
  }

  async function saveOrderPricing() {
    if (!editingOrderId) return;

    try {
      const { error } = await supabase
        .from("orders")
        .update({
          unit_price: parseFloat(editUnitPrice) || 0,
          frame_charges: parseFloat(editFrameCharges) || 0,
        })
        .eq("order_id", editingOrderId);

      if (error) throw error;

      await fetchOrders();
      setEditingOrderId(null);
      alert("Pricing updated successfully!");
    } catch (error) {
      console.error("Error updating pricing:", error);
      alert("Failed to update pricing");
    }
  }

  function printInvoice(invoice: Invoice) {
    setShowPrintInvoice(invoice);
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Finance</h1>
          <p className="text-gray-600 mt-1">Manage orders, pricing, and invoices</p>
        </div>
        {selectedOrders.length > 0 && (
          <Button onClick={openInvoiceForm}>
            <FileText className="h-4 w-4 mr-2" />
            Generate Invoice ({selectedOrders.length} orders)
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Total Revenue
            </CardTitle>
            <DollarSign className="h-5 w-5 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              ${totalRevenue.toFixed(2)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Paid
            </CardTitle>
            <TrendingUp className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              ${totalPaid.toFixed(2)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Unpaid
            </CardTitle>
            <TrendingDown className="h-5 w-5 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">
              ${totalUnpaid.toFixed(2)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Customer
              </label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
              >
                <option value="">All Customers</option>
                {customers.map((customer) => (
                  <option key={customer.customer_id} value={customer.customer_id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                From Date
              </label>
              <Input
                type="date"
                value={dateFromFilter}
                onChange={(e) => setDateFromFilter(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                To Date
              </label>
              <Input
                type="date"
                value={dateToFilter}
                onChange={(e) => setDateToFilter(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Payment Status
              </label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value as any)}
              >
                <option value="all">All</option>
                <option value="Unpaid">Unpaid</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-2 border-b">
        <button
          onClick={() => setActiveTab("orders")}
          className={`px-4 py-2 font-medium ${
            activeTab === "orders"
              ? "border-b-2 border-blue-600 text-blue-600"
              : "text-gray-600"
          }`}
        >
          Orders
        </button>
        <button
          onClick={() => setActiveTab("invoices")}
          className={`px-4 py-2 font-medium ${
            activeTab === "invoices"
              ? "border-b-2 border-blue-600 text-blue-600"
              : "text-gray-600"
          }`}
        >
          Invoices
        </button>
      </div>

      {activeTab === "orders" && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Select
                    </th>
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
                      Unit Price
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Frame
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Payment
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-8 text-center text-gray-500">
                        No orders found
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => {
                      const isSelected = selectedOrders.find((o) => o.order_id === order.order_id);
                      const isEditing = editingOrderId === order.order_id;
                      const totalQty = order.order_line_items.reduce((sum, item) => sum + item.qty, 0);
                      const totalPrice = (order.unit_price || 0) * totalQty;

                      return (
                        <tr key={order.order_id} className={`hover:bg-gray-50 ${isSelected ? "bg-blue-50" : ""}`}>
                          <td className="px-4 py-3 text-center">
                            {order.payment_status === "Unpaid" && (
                              <input
                                type="checkbox"
                                checked={!!isSelected}
                                onChange={() => toggleOrderSelection(order)}
                                className="h-4 w-4"
                              />
                            )}
                          </td>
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
                            {totalQty} pcs
                          </td>
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={editUnitPrice}
                                onChange={(e) => setEditUnitPrice(e.target.value)}
                                className="h-8 w-24"
                              />
                            ) : (
                              <span className="text-sm text-gray-900">
                                ${(order.unit_price || 0).toFixed(2)}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={editFrameCharges}
                                onChange={(e) => setEditFrameCharges(e.target.value)}
                                className="h-8 w-24"
                              />
                            ) : (
                              <span className="text-sm text-gray-900">
                                ${(order.frame_charges || 0).toFixed(2)}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-lg font-bold text-green-600">
                              ${getOrderTotal(order).toFixed(2)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-1 text-xs font-medium rounded ${
                              order.payment_status === "Paid"
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}>
                              {order.payment_status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <div className="flex gap-1">
                                <Button size="sm" onClick={saveOrderPricing}>
                                  <Save className="h-3 w-3" />
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => setEditingOrderId(null)}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            ) : (
                              order.payment_status === "Unpaid" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => startEditingOrder(order)}
                                >
                                  <Edit className="h-3 w-3 mr-1" />
                                  Edit
                                </Button>
                              )
                            )}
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
      )}

      {activeTab === "invoices" && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Invoice #
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Customer
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Orders
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {invoices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                        No invoices yet
                      </td>
                    </tr>
                  ) : (
                    invoices.map((invoice) => (
                      <tr key={invoice.invoice_id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <span className="font-mono font-bold text-gray-900">
                            {invoice.invoice_number}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-bold text-blue-600">
                            {invoice.customers.name}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {new Date(invoice.invoice_date).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {invoice.invoice_items.length} order(s)
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-2xl font-bold text-green-600">
                            ${invoice.amount.toFixed(2)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => printInvoice(invoice)}
                          >
                            <Printer className="h-4 w-4 mr-2" />
                            Print
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {showInvoiceForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-3xl w-full p-6 space-y-4 max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Generate Invoice</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowInvoiceForm(false);
                  setSelectedOrders([]);
                  setSelectedCustomerId("");
                }}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-600">Customer</p>
                <p className="font-bold">{selectedOrders[0]?.customers.name}</p>
              </div>

              <div>
                <p className="text-sm font-medium mb-2">Selected Orders:</p>
                <div className="space-y-2">
                  {selectedOrders.map((order) => {
                    const totalQty = order.order_line_items.reduce((sum, item) => sum + item.qty, 0);
                    const totalPrice = (order.unit_price || 0) * totalQty;
                    
                    return (
                      <div key={order.order_id} className="p-3 bg-gray-50 rounded">
                        <p className="text-sm font-medium">
                          {order.order_line_items.map((item, idx) => (
                            <span key={idx}>
                              {item.designs.design_name} v{item.designs.version} ({item.qty} pcs)
                              {idx < order.order_line_items.length - 1 && ", "}
                            </span>
                          ))}
                        </p>
                        <div className="flex justify-between mt-1 text-xs text-gray-600">
                          <span>Unit Price: ${(order.unit_price || 0).toFixed(2)}/pc × {totalQty} = ${totalPrice.toFixed(2)}</span>
                          {order.frame_charges && order.frame_charges > 0 && (
                            <span>Frame: ${order.frame_charges.toFixed(2)}</span>
                          )}
                          <span className="font-bold">Total: ${getOrderTotal(order).toFixed(2)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-bold">Invoice Total</span>
                  <span className="text-3xl font-bold text-green-600">
                    ${selectedOrders.reduce((sum, o) => sum + getOrderTotal(o), 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button onClick={handleGenerateInvoice} className="flex-1">
                  Generate Invoice & Mark as Paid
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setShowInvoiceForm(false);
                    setSelectedOrders([]);
                    setSelectedCustomerId("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPrintInvoice && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-auto">
            <div className="p-6 space-y-6 print:p-0">
              <div className="hidden print:block text-center mb-8">
                <h1 className="text-3xl font-bold">INVOICE</h1>
                <p className="text-sm text-gray-600 mt-2">Silkscreen ERP System</p>
              </div>

              <div className="flex items-center justify-between print:hidden">
                <h2 className="text-2xl font-bold">Invoice Preview</h2>
                <div className="flex gap-2">
                  <Button onClick={handlePrint}>
                    <Printer className="h-4 w-4 mr-2" />
                    Print
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowPrintInvoice(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>

              <div className="invoice-print-content border p-8 space-y-6 print:border-0">
                <div className="grid grid-cols-2 gap-8">
                  <div>
                    <h3 className="font-bold text-lg mb-2">From:</h3>
                    <p className="font-bold">Mahar Akariz</p>
                    <p className="text-sm text-gray-600">58(A), 25 x 26,</p>
                    <p className="text-sm text-gray-600">Aung Myay Thar San Township, Mandalay.</p>
                    <p className="text-sm text-gray-600">09969771883</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">Invoice Number</p>
                    <p className="font-bold text-lg">{showPrintInvoice.invoice_number}</p>
                    <p className="text-sm text-gray-600 mt-2">Date</p>
                    <p className="font-medium">
                      {new Date(showPrintInvoice.invoice_date).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-lg mb-2">Bill To:</h3>
                  <p className="font-bold">{showPrintInvoice.customers.name}</p>
                  {showPrintInvoice.customers.contact_info && (
                    <p className="text-sm text-gray-600">{showPrintInvoice.customers.contact_info}</p>
                  )}
                </div>

                <div>
                  <table className="w-full">
                    <thead className="border-b-2 border-gray-300">
                      <tr>
                        <th className="text-left py-2">Description</th>
                        <th className="text-right py-2">Qty</th>
                        <th className="text-right py-2">Unit Price</th>
                        <th className="text-right py-2">Total Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {showPrintInvoice.invoice_items.map((item) => {
                        const order = item.orders;
                        const totalQty = order.order_line_items.reduce((sum, item) => sum + item.qty, 0);
                        const unitPrice = order.unit_price || 0;
                        const totalPrice = unitPrice * totalQty;
                        
                        return (
                          <tr key={item.order_id} className="border-b">
                            <td className="py-3">
                              {order.order_line_items.map((lineItem, idx) => (
                                <div key={idx}>
                                  {lineItem.designs.design_name} v{lineItem.designs.version}
                                </div>
                              ))}
                              {order.garment_type && (
                                <div className="text-xs text-gray-600">({order.garment_type})</div>
                              )}
                              {order.color_count && (
                                <div className="text-xs font-medium text-blue-600">
                                  {order.color_count} {order.color_count === 1 ? 'color' : 'colors'}
                                </div>
                              )}
                            </td>
                            <td className="text-right py-3">
                              {totalQty} pcs
                            </td>
                            <td className="text-right py-3">
                              ${unitPrice.toFixed(2)}
                            </td>
                            <td className="text-right py-3">
                              ${totalPrice.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                      
                      {showPrintInvoice.invoice_items.some((item) => item.orders.frame_charges && item.orders.frame_charges > 0) && (
                        showPrintInvoice.invoice_items
                          .filter((item) => item.orders.frame_charges && item.orders.frame_charges > 0)
                          .map((item) => (
                            <tr key={`frame-${item.order_id}`} className="border-b">
                              <td className="py-3">
                                Frame Charges
                                <div className="text-xs text-gray-600">
                                  (for {item.orders.order_line_items.map(li => li.designs.design_name).join(", ")})
                                </div>
                              </td>
                              <td className="text-right py-3">-</td>
                              <td className="text-right py-3">-</td>
                              <td className="text-right py-3">
                                ${(item.orders.frame_charges || 0).toFixed(2)}
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                    <tfoot className="border-t-2 border-gray-300">
                      <tr>
                        <td colSpan={3} className="py-4 font-bold text-lg">Grand Total</td>
                        <td className="text-right py-4 font-bold text-lg">
                          ${showPrintInvoice.amount.toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="text-center text-sm text-gray-600 pt-8 border-t">
                  <p>Thank you for your business!</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @media print {
          @page {
            margin: 0.5in;
            size: A4;
          }
          
          body * {
            visibility: hidden;
          }
          
          .invoice-print-content,
          .invoice-print-content * {
            visibility: visible !important;
          }
          
          .invoice-print-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          
          .print\\:hidden {
            display: none !important;
          }
          
          .print\\:block {
            display: block !important;
          }
          
          /* Automatic page breaks for long invoices */
          table tbody tr {
            page-break-inside: avoid;
          }
          
          /* Start new page after ~15 rows to prevent cutoff */
          table tbody tr:nth-child(15n) {
            page-break-after: auto;
          }
        }
      `}</style>
    </div>
  );
}