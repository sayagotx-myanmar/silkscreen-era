"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Package, 
  DollarSign,
  Calendar,
  FileText
} from "lucide-react";

interface SalesReport {
  totalOrders: number;
  confirmedOrders: number;
  productionOrders: number;
  readyOrders: number;
  totalRevenue: number;
  totalQuantity: number;
}

interface CustomerReport {
  customer_id: string;
  customer_name: string;
  total_orders: number;
  total_quantity: number;
  total_revenue: number;
}

interface DesignReport {
  design_id: string;
  design_name: string;
  version: number;
  total_orders: number;
  total_quantity: number;
}

interface FinancialReport {
  totalIncome: number;
  customerIncome: number;
  otherIncome: number;
  totalExpenses: number;
  factoryExpenses: number;
  personalExpenses: number;
  otherExpenses: number;
  netProfit: number;
}

interface InventoryReport {
  color_name: string;
  current_stock: number;
  alert_limit: number;
  status: string;
}

export default function ReportsPage() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(false);

  // Report data
  const [salesReport, setSalesReport] = useState<SalesReport | null>(null);
  const [customerReports, setCustomerReports] = useState<CustomerReport[]>([]);
  const [designReports, setDesignReports] = useState<DesignReport[]>([]);
  const [financialReport, setFinancialReport] = useState<FinancialReport | null>(null);
  const [inventoryReport, setInventoryReport] = useState<InventoryReport[]>([]);

  useEffect(() => {
    // Set default date range (last 30 days)
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 30);
    
    setDateFrom(thirtyDaysAgo.toISOString().split("T")[0]);
    setDateTo(today.toISOString().split("T")[0]);
  }, []);

  useEffect(() => {
    if (dateFrom && dateTo) {
      generateReports();
    }
  }, [dateFrom, dateTo]);

  async function generateReports() {
    setLoading(true);
    try {
      await Promise.all([
        fetchSalesReport(),
        fetchCustomerReports(),
        fetchDesignReports(),
        fetchFinancialReport(),
        fetchInventoryReport(),
      ]);
    } catch (error) {
      console.error("Error generating reports:", error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchSalesReport() {
    const { data: orders, error } = await supabase
      .from("orders")
      .select(`
        order_id,
        status,
        created_at,
        order_line_items (qty)
      `)
      .gte("created_at", dateFrom)
      .lte("created_at", dateTo + "T23:59:59");

    if (error) {
      console.error("Error fetching sales report:", error);
      return;
    }

    const totalOrders = orders?.length || 0;
    const confirmedOrders = orders?.filter((o) => o.status === "Confirmed").length || 0;
    const productionOrders = orders?.filter((o) => o.status === "Production").length || 0;
    const readyOrders = orders?.filter((o) => o.status === "Ready").length || 0;

    const totalQuantity = orders?.reduce((sum, order) => {
      const orderQty = order.order_line_items.reduce((qtySum, item) => qtySum + item.qty, 0);
      return sum + orderQty;
    }, 0) || 0;

    // Get revenue from income table (customer income only)
    const { data: incomeData } = await supabase
      .from("income")
      .select("amount")
      .eq("income_type", "customer")
      .gte("income_date", dateFrom)
      .lte("income_date", dateTo);

    const totalRevenue = incomeData?.reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0) || 0;

    setSalesReport({
      totalOrders,
      confirmedOrders,
      productionOrders,
      readyOrders,
      totalRevenue,
      totalQuantity,
    });
  }

  async function fetchCustomerReports() {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        customer_id,
        customers (name),
        order_line_items (qty)
      `)
      .gte("created_at", dateFrom)
      .lte("created_at", dateTo + "T23:59:59");

    if (error) {
      console.error("Error fetching customer reports:", error);
      return;
    }

    // Group by customer
    const customerMap: Record<string, CustomerReport> = {};

    data?.forEach((order: any) => {
      const customerId = order.customer_id;
      const customerName = order.customers?.name || "Unknown";
      const orderQty = order.order_line_items.reduce((sum: number, item: any) => sum + item.qty, 0);

      if (!customerMap[customerId]) {
        customerMap[customerId] = {
          customer_id: customerId,
          customer_name: customerName,
          total_orders: 0,
          total_quantity: 0,
          total_revenue: 0,
        };
      }

      customerMap[customerId].total_orders += 1;
      customerMap[customerId].total_quantity += orderQty;
    });

    // Get revenue per customer
    const { data: incomeData } = await supabase
      .from("income")
      .select("customer_id, amount")
      .eq("income_type", "customer")
      .gte("income_date", dateFrom)
      .lte("income_date", dateTo);

    incomeData?.forEach((income: any) => {
      if (customerMap[income.customer_id]) {
        customerMap[income.customer_id].total_revenue += parseFloat(income.amount.toString());
      }
    });

    const customerReportsArray = Object.values(customerMap).sort((a, b) => b.total_revenue - a.total_revenue);
    setCustomerReports(customerReportsArray);
  }

  async function fetchDesignReports() {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        order_line_items (
          qty,
          design_id,
          designs (design_name, version)
        )
      `)
      .gte("created_at", dateFrom)
      .lte("created_at", dateTo + "T23:59:59");

    if (error) {
      console.error("Error fetching design reports:", error);
      return;
    }

    // Group by design
    const designMap: Record<string, DesignReport> = {};

    data?.forEach((order: any) => {
      order.order_line_items.forEach((item: any) => {
        const designId = item.design_id;
        const designName = item.designs?.design_name || "Unknown";
        const version = item.designs?.version || 1;
        const qty = item.qty;

        if (!designMap[designId]) {
          designMap[designId] = {
            design_id: designId,
            design_name: designName,
            version: version,
            total_orders: 0,
            total_quantity: 0,
          };
        }

        designMap[designId].total_orders += 1;
        designMap[designId].total_quantity += qty;
      });
    });

    const designReportsArray = Object.values(designMap).sort((a, b) => b.total_quantity - a.total_quantity);
    setDesignReports(designReportsArray);
  }

  async function fetchFinancialReport() {
    // Income
    const { data: incomeData } = await supabase
      .from("income")
      .select("*")
      .gte("income_date", dateFrom)
      .lte("income_date", dateTo);

    const totalIncome = incomeData?.reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0) || 0;
    const customerIncome = incomeData?.filter((i) => i.income_type === "customer")
      .reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0) || 0;
    const otherIncome = incomeData?.filter((i) => i.income_type === "other")
      .reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0) || 0;

    // Expenses
    const { data: expenseData } = await supabase
      .from("expenses")
      .select("*")
      .gte("expense_date", dateFrom)
      .lte("expense_date", dateTo);

    const totalExpenses = expenseData?.reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0) || 0;
    const factoryExpenses = expenseData?.filter((e) => e.expense_type === "factory")
      .reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0) || 0;
    const personalExpenses = expenseData?.filter((e) => e.expense_type === "personal")
      .reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0) || 0;
    const otherExpenses = expenseData?.filter((e) => e.expense_type === "other")
      .reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0) || 0;

    const netProfit = totalIncome - totalExpenses;

    setFinancialReport({
      totalIncome,
      customerIncome,
      otherIncome,
      totalExpenses,
      factoryExpenses,
      personalExpenses,
      otherExpenses,
      netProfit,
    });
  }

  async function fetchInventoryReport() {
    const { data, error } = await supabase
      .from("ink_inventory")
      .select("*")
      .order("color_name");

    if (error) {
      console.error("Error fetching inventory report:", error);
      return;
    }

    const inventoryData = data?.map((item) => ({
      color_name: item.color_name,
      current_stock: item.manual_stock_level,
      alert_limit: item.alert_limit,
      status: item.manual_stock_level < item.alert_limit ? "Low" : "OK",
    })) || [];

    setInventoryReport(inventoryData);
  }

  if (loading && !salesReport) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Loading reports...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Reports & Analytics</h1>
        <p className="text-gray-600 mt-1">Business insights and performance metrics</p>
      </div>

      {/* Date Range Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Date Range
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                From
              </label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                To
              </label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
            <Button onClick={generateReports}>
              Generate Reports
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sales Overview */}
      {salesReport && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Sales Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-gray-600">Total Orders</p>
                <p className="text-3xl font-bold text-blue-600">{salesReport.totalOrders}</p>
              </div>
              <div className="p-4 bg-yellow-50 rounded-lg">
                <p className="text-sm text-gray-600">Confirmed</p>
                <p className="text-3xl font-bold text-yellow-600">{salesReport.confirmedOrders}</p>
              </div>
              <div className="p-4 bg-purple-50 rounded-lg">
                <p className="text-sm text-gray-600">In Production</p>
                <p className="text-3xl font-bold text-purple-600">{salesReport.productionOrders}</p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <p className="text-sm text-gray-600">Ready</p>
                <p className="text-3xl font-bold text-green-600">{salesReport.readyOrders}</p>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2 mt-4">
              <div className="p-4 bg-indigo-50 rounded-lg">
                <p className="text-sm text-gray-600">Total Pieces Produced</p>
                <p className="text-3xl font-bold text-indigo-600">{salesReport.totalQuantity}</p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <p className="text-sm text-gray-600">Total Revenue</p>
                <p className="text-3xl font-bold text-green-600">${salesReport.totalRevenue.toFixed(2)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Financial Summary */}
      {financialReport && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Financial Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              {/* Income */}
              <div className="space-y-3">
                <h3 className="font-semibold text-green-700">Income</h3>
                <div className="space-y-2">
                  <div className="flex justify-between p-3 bg-green-50 rounded">
                    <span className="text-sm">Customer Income</span>
                    <span className="font-bold text-green-700">
                      ${financialReport.customerIncome.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between p-3 bg-green-50 rounded">
                    <span className="text-sm">Other Income</span>
                    <span className="font-bold text-green-700">
                      ${financialReport.otherIncome.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between p-3 bg-green-100 rounded border-2 border-green-200">
                    <span className="font-semibold">Total Income</span>
                    <span className="font-bold text-green-800">
                      ${financialReport.totalIncome.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Expenses */}
              <div className="space-y-3">
                <h3 className="font-semibold text-red-700">Expenses</h3>
                <div className="space-y-2">
                  <div className="flex justify-between p-3 bg-red-50 rounded">
                    <span className="text-sm">Factory Expenses</span>
                    <span className="font-bold text-red-700">
                      ${financialReport.factoryExpenses.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between p-3 bg-red-50 rounded">
                    <span className="text-sm">Personal Expenses</span>
                    <span className="font-bold text-red-700">
                      ${financialReport.personalExpenses.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between p-3 bg-red-50 rounded">
                    <span className="text-sm">Other Expenses</span>
                    <span className="font-bold text-red-700">
                      ${financialReport.otherExpenses.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between p-3 bg-red-100 rounded border-2 border-red-200">
                    <span className="font-semibold">Total Expenses</span>
                    <span className="font-bold text-red-800">
                      ${financialReport.totalExpenses.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Profit */}
            <div className={`mt-4 p-4 rounded-lg border-2 ${
              financialReport.netProfit >= 0
                ? "bg-blue-50 border-blue-200"
                : "bg-red-50 border-red-200"
            }`}>
              <div className="flex justify-between items-center">
                <span className="text-lg font-semibold">Net Profit</span>
                <span className={`text-3xl font-bold ${
                  financialReport.netProfit >= 0 ? "text-blue-700" : "text-red-700"
                }`}>
                  ${financialReport.netProfit.toFixed(2)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top Customers */}
      {customerReports.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Top Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {customerReports.slice(0, 10).map((customer, index) => (
                <div
                  key={customer.customer_id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-gray-400">#{index + 1}</span>
                    <div>
                      <p className="font-medium">{customer.customer_name}</p>
                      <p className="text-sm text-gray-600">
                        {customer.total_orders} orders • {customer.total_quantity} pieces
                      </p>
                    </div>
                  </div>
                  <span className="text-lg font-bold text-green-600">
                    ${customer.total_revenue.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top Designs */}
      {designReports.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Top Designs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {designReports.slice(0, 10).map((design, index) => (
                <div
                  key={design.design_id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-gray-400">#{index + 1}</span>
                    <div>
                      <p className="font-medium">
                        {design.design_name} v{design.version}
                      </p>
                      <p className="text-sm text-gray-600">
                        {design.total_orders} orders
                      </p>
                    </div>
                  </div>
                  <span className="text-lg font-bold text-blue-600">
                    {design.total_quantity} pieces
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Inventory Status */}
      {inventoryReport.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Inventory Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {inventoryReport.map((item) => (
                <div
                  key={item.color_name}
                  className={`flex items-center justify-between p-3 rounded ${
                    item.status === "Low" ? "bg-red-50 border border-red-200" : "bg-green-50"
                  }`}
                >
                  <div>
                    <p className="font-medium">{item.color_name}</p>
                    <p className="text-sm text-gray-600">
                      Alert at: {item.alert_limit}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-2xl font-bold ${
                      item.status === "Low" ? "text-red-600" : "text-green-600"
                    }`}>
                      {item.current_stock}
                    </p>
                    <span className={`text-xs px-2 py-1 rounded ${
                      item.status === "Low"
                        ? "bg-red-100 text-red-800"
                        : "bg-green-100 text-green-800"
                    }`}>
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}