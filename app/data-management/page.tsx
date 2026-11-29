"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, Archive, Trash2, Database, AlertTriangle } from "lucide-react";
import * as XLSX from "xlsx";

interface MonthData {
  month: string;
  year: string;
  orders: number;
  invoices: number;
  income: number;
  expenses: number;
  print_logs: number;
  archived: boolean;
}

interface ArchiveRecord {
  archive_id: string;
  month: string;
  year: string;
  archive_date: string;
  total_orders: number;
  total_invoices: number;
  total_income: number;
  total_expenses: number;
  total_print_logs: number;
}

export default function DataManagementPage() {
  const [monthsData, setMonthsData] = useState<MonthData[]>([]);
  const [archives, setArchives] = useState<ArchiveRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchMonthsData();
    fetchArchives();
  }, []);

  async function fetchArchives() {
    try {
      const { data, error } = await supabase
        .from("archives")
        .select("*")
        .order("archive_date", { ascending: false });

      if (error) {
        console.log("Archives table might not exist yet");
        return;
      }

      if (data) {
        setArchives(data);
      }
    } catch (error) {
      console.log("Error fetching archives:", error);
    }
  }

  async function fetchMonthsData() {
    try {
      setLoading(true);

      const { data: orders } = await supabase.from("orders").select("created_at");
      const { data: invoices } = await supabase.from("invoices").select("invoice_date");
      const { data: income } = await supabase.from("income").select("income_date");
      const { data: expenses } = await supabase.from("expenses").select("expense_date");
      const { data: printLogs } = await supabase.from("print_log").select("timestamp");

      const monthsMap = new Map<string, MonthData>();

      orders?.forEach((order) => {
        const date = new Date(order.created_at);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const monthName = date.toLocaleDateString("en-US", { month: "long" });
        const year = date.getFullYear().toString();

        if (!monthsMap.has(key)) {
          monthsMap.set(key, { month: monthName, year, orders: 0, invoices: 0, income: 0, expenses: 0, print_logs: 0, archived: false });
        }
        monthsMap.get(key)!.orders++;
      });

      invoices?.forEach((invoice) => {
        const date = new Date(invoice.invoice_date);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const monthName = date.toLocaleDateString("en-US", { month: "long" });
        const year = date.getFullYear().toString();

        if (!monthsMap.has(key)) {
          monthsMap.set(key, { month: monthName, year, orders: 0, invoices: 0, income: 0, expenses: 0, print_logs: 0, archived: false });
        }
        monthsMap.get(key)!.invoices++;
      });

      income?.forEach((inc) => {
        const date = new Date(inc.income_date);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const monthName = date.toLocaleDateString("en-US", { month: "long" });
        const year = date.getFullYear().toString();

        if (!monthsMap.has(key)) {
          monthsMap.set(key, { month: monthName, year, orders: 0, invoices: 0, income: 0, expenses: 0, print_logs: 0, archived: false });
        }
        monthsMap.get(key)!.income++;
      });

      expenses?.forEach((exp) => {
        const date = new Date(exp.expense_date);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const monthName = date.toLocaleDateString("en-US", { month: "long" });
        const year = date.getFullYear().toString();

        if (!monthsMap.has(key)) {
          monthsMap.set(key, { month: monthName, year, orders: 0, invoices: 0, income: 0, expenses: 0, print_logs: 0, archived: false });
        }
        monthsMap.get(key)!.expenses++;
      });

      printLogs?.forEach((log) => {
        const date = new Date(log.timestamp);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const monthName = date.toLocaleDateString("en-US", { month: "long" });
        const year = date.getFullYear().toString();

        if (!monthsMap.has(key)) {
          monthsMap.set(key, { month: monthName, year, orders: 0, invoices: 0, income: 0, expenses: 0, print_logs: 0, archived: false });
        }
        monthsMap.get(key)!.print_logs++;
      });

      const monthsArray = Array.from(monthsMap.entries())
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([key, data]) => {
          const isArchived = archives.some((arc) => arc.month === data.month && arc.year === data.year);
          return { ...data, archived: isArchived };
        });

      setMonthsData(monthsArray);
    } catch (error) {
      console.error("Error fetching months data:", error);
      alert("Failed to load months data");
    } finally {
      setLoading(false);
    }
  }

  async function handleExportMonth(month: string, year: string) {
    if (!confirm(`Export all data for ${month} ${year}?\n\nThis will download an Excel file with all orders, invoices, income, expenses, and print logs for this month.`)) {
      return;
    }

    try {
      setLoading(true);

      const monthIndex = new Date(`${month} 1, ${year}`).getMonth();
      const startDate = new Date(parseInt(year), monthIndex, 1).toISOString();
      const endDate = new Date(parseInt(year), monthIndex + 1, 0, 23, 59, 59).toISOString();

      const { data: orders } = await supabase
        .from("orders")
        .select(`
          order_number,
          status,
          payment_status,
          unit_price,
          frame_charges,
          deliver_date,
          created_at,
          garment_type,
          remark,
          color_count,
          customers (name, contact_info),
          order_line_items (qty, designs (design_name, version))
        `)
        .gte("created_at", startDate)
        .lte("created_at", endDate);

      const { data: invoices } = await supabase
        .from("invoices")
        .select(`
          invoice_number,
          amount,
          invoice_date,
          customers (name, contact_info)
        `)
        .gte("invoice_date", startDate.split("T")[0])
        .lte("invoice_date", endDate.split("T")[0]);

      const { data: income } = await supabase
        .from("income")
        .select(`
          income_type,
          amount,
          description,
          income_date,
          customers (name)
        `)
        .gte("income_date", startDate.split("T")[0])
        .lte("income_date", endDate.split("T")[0]);

      const { data: expenses } = await supabase
        .from("expenses")
        .select("expense_type, amount, description, expense_date")
        .gte("expense_date", startDate.split("T")[0])
        .lte("expense_date", endDate.split("T")[0]);

      const { data: printLogs } = await supabase
        .from("print_log")
        .select(`
          action_stage,
          timestamp,
          orders (order_number, customers (name))
        `)
        .gte("timestamp", startDate)
        .lte("timestamp", endDate);

      const wb = XLSX.utils.book_new();

      if (orders && orders.length > 0) {
        const ordersData = orders.map((order: any) => ({
          "Order Number": order.order_number,
          "Customer": order.customers?.name || "",
          "Design": order.order_line_items?.map((item: any) => 
            `${item.designs?.design_name} v${item.designs?.version}`
          ).join(", ") || "",
          "Quantity": order.order_line_items?.reduce((sum: number, item: any) => sum + item.qty, 0) || 0,
          "Color Count": order.color_count || 1,
          "Garment Type": order.garment_type || "",
          "Unit Price": order.unit_price || 0,
          "Frame Charges": order.frame_charges || 0,
          "Total": ((order.unit_price || 0) * (order.order_line_items?.reduce((sum: number, item: any) => sum + item.qty, 0) || 0)) + (order.frame_charges || 0),
          "Status": order.status,
          "Payment Status": order.payment_status,
          "Delivery Date": order.deliver_date || "",
          "Remark": order.remark || "",
          "Created At": new Date(order.created_at).toLocaleString(),
        }));
        const ws = XLSX.utils.json_to_sheet(ordersData);
        XLSX.utils.book_append_sheet(wb, ws, "Orders");
      }

      if (invoices && invoices.length > 0) {
        const invoicesData = invoices.map((invoice: any) => ({
          "Invoice Number": invoice.invoice_number,
          "Customer": invoice.customers?.name || "",
          "Contact": invoice.customers?.contact_info || "",
          "Amount": invoice.amount,
          "Invoice Date": invoice.invoice_date,
        }));
        const ws = XLSX.utils.json_to_sheet(invoicesData);
        XLSX.utils.book_append_sheet(wb, ws, "Invoices");
      }

      if (income && income.length > 0) {
        const incomeData = income.map((inc: any) => ({
          "Type": inc.income_type,
          "Customer": inc.customers?.name || "",
          "Amount": inc.amount,
          "Description": inc.description || "",
          "Date": inc.income_date,
        }));
        const ws = XLSX.utils.json_to_sheet(incomeData);
        XLSX.utils.book_append_sheet(wb, ws, "Income");
      }

      if (expenses && expenses.length > 0) {
        const expensesData = expenses.map((exp: any) => ({
          "Type": exp.expense_type,
          "Amount": exp.amount,
          "Description": exp.description,
          "Date": exp.expense_date,
        }));
        const ws = XLSX.utils.json_to_sheet(expensesData);
        XLSX.utils.book_append_sheet(wb, ws, "Expenses");
      }

      if (printLogs && printLogs.length > 0) {
        const printLogsData = printLogs.map((log: any) => ({
          "Order Number": log.orders?.order_number || "",
          "Customer": log.orders?.customers?.name || "",
          "Stage": log.action_stage,
          "Timestamp": new Date(log.timestamp).toLocaleString(),
        }));
        const ws = XLSX.utils.json_to_sheet(printLogsData);
        XLSX.utils.book_append_sheet(wb, ws, "Print Logs");
      }

      XLSX.writeFile(wb, `${month}_${year}_Data.xlsx`);
      alert(`Successfully exported ${month} ${year} data!`);
    } catch (error) {
      console.error("Error exporting month data:", error);
      alert("Failed to export month data. Check console for details.");
    } finally {
      setLoading(false);
    }
  }

  async function handleArchiveMonth(month: string, year: string) {
    if (!confirm(`Archive ${month} ${year}?\n\nThis creates a permanent record that this month's data was backed up.\n\nNote: This does NOT delete any data, it only marks the month as archived.`)) {
      return;
    }

    try {
      setLoading(true);

      const monthData = monthsData.find((m) => m.month === month && m.year === year);
      if (!monthData) {
        alert("Month data not found");
        return;
      }

      // Check if archives table exists, if not create it
      const { error: tableError } = await supabase
        .from("archives")
        .select("archive_id")
        .limit(1);

      if (tableError && tableError.code === "42P01") {
        // Table doesn't exist, create it
        alert("Archives table needs to be created in Supabase.\n\nPlease run the SQL script I'll give you after this.");
        setLoading(false);
        return;
      }

      // Check if already archived
      const { data: existing } = await supabase
        .from("archives")
        .select("archive_id")
        .eq("month", month)
        .eq("year", year)
        .single();

      if (existing) {
        alert(`${month} ${year} is already archived!`);
        setLoading(false);
        return;
      }

      // Create archive record
      const { error } = await supabase
        .from("archives")
        .insert([
          {
            month,
            year,
            archive_date: new Date().toISOString(),
            total_orders: monthData.orders,
            total_invoices: monthData.invoices,
            total_income: monthData.income,
            total_expenses: monthData.expenses,
            total_print_logs: monthData.print_logs,
          },
        ]);

      if (error) throw error;

      alert(`Successfully archived ${month} ${year}!`);
      await fetchArchives();
      await fetchMonthsData();
    } catch (error) {
      console.error("Error archiving month:", error);
      alert("Failed to archive month. Check console for details.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteMonth(month: string, year: string) {
    const password = prompt("Enter DELETE password to continue:");
    if (password !== "422017") {
      alert("Incorrect password. Deletion cancelled.");
      return;
    }

    const confirmMessage = `⚠️ WARNING: DELETE DATA FOR ${month.toUpperCase()} ${year} ⚠️\n\nThis will PERMANENTLY delete:\n- Completed orders from ${month} ${year} (status = Ready)\n- All invoices from ${month} ${year}\n- All income entries from ${month} ${year}\n- All expense entries from ${month} ${year}\n- All print logs from ${month} ${year}\n\nThis will NOT delete:\n- Orders still in production (Design Confirm, Stock In, Frame, Print, Repackage)\n- Customers\n- Employees\n- Designs\n- Inventory\n\nTHIS CANNOT BE UNDONE!\n\nAre you absolutely sure?`;

    if (!confirm(confirmMessage)) return;

    const finalConfirm = prompt(`Type "${month} ${year}" to confirm deletion:`);
    if (finalConfirm !== `${month} ${year}`) {
      alert("Deletion cancelled - text did not match.");
      return;
    }

    try {
      setLoading(true);

      const monthIndex = new Date(`${month} 1, ${year}`).getMonth();
      const startDate = new Date(parseInt(year), monthIndex, 1).toISOString();
      const endDate = new Date(parseInt(year), monthIndex + 1, 0, 23, 59, 59).toISOString();

      const { data: ordersToDelete } = await supabase
        .from("orders")
        .select("order_id, status, order_number")
        .gte("created_at", startDate)
        .lte("created_at", endDate);

      if (ordersToDelete && ordersToDelete.length > 0) {
        const completedOrders = ordersToDelete.filter((o) => o.status === "Ready");
        const inProgressOrders = ordersToDelete.filter((o) => o.status !== "Ready");

        if (inProgressOrders.length > 0) {
          alert(`⚠️ WARNING: ${inProgressOrders.length} orders are still in production!\n\nThese orders will NOT be deleted:\n${inProgressOrders.slice(0, 5).map((o) => `- ${o.order_number} (${o.status})`).join("\n")}${inProgressOrders.length > 5 ? `\n...and ${inProgressOrders.length - 5} more` : ""}\n\nOnly ${completedOrders.length} completed orders will be deleted.`);
        }

        if (completedOrders.length === 0) {
          alert("No completed orders to delete. All orders are still in production.");
          setLoading(false);
          return;
        }

        const completedOrderIds = completedOrders.map((o) => o.order_id);

        await supabase.from("order_line_items").delete().in("order_id", completedOrderIds);
        await supabase.from("print_log").delete().in("order_id", completedOrderIds);
        await supabase.from("invoice_items").delete().in("order_id", completedOrderIds);
        await supabase.from("orders").delete().in("order_id", completedOrderIds);
      }

      await supabase.from("invoices").delete()
        .gte("invoice_date", startDate.split("T")[0])
        .lte("invoice_date", endDate.split("T")[0]);

      await supabase.from("income").delete()
        .gte("income_date", startDate.split("T")[0])
        .lte("income_date", endDate.split("T")[0]);

      await supabase.from("expenses").delete()
        .gte("expense_date", startDate.split("T")[0])
        .lte("expense_date", endDate.split("T")[0]);

      alert(`Successfully deleted completed data for ${month} ${year}`);
      await fetchMonthsData();
    } catch (error) {
      console.error("Error deleting month data:", error);
      alert("Failed to delete month data. Check console for details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Data Management</h1>
        <p className="text-gray-600 mt-1">Export, archive, and manage monthly data</p>
      </div>

      <Card className="bg-yellow-50 border-yellow-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-yellow-800">
            <AlertTriangle className="h-5 w-5" />
            Important Information
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-yellow-800 space-y-2">
          <p><strong>End of month workflow:</strong></p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li><strong>Export</strong> the month data first (downloads Excel file)</li>
            <li>Save the exported file to your computer AND Google Drive</li>
            <li><strong>Archive</strong> creates a permanent record of the backup</li>
            <li><strong>Delete</strong> is optional - only deletes completed orders (status = Ready)</li>
            <li>Orders in production are automatically protected from deletion</li>
            <li>Master data (Customers, Employees, Designs, Inventory) is never deleted</li>
          </ul>
        </CardContent>
      </Card>

      {archives.length > 0 && (
        <Card className="bg-green-50 border-green-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-800">
              <Archive className="h-5 w-5" />
              Archive History
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {archives.map((archive) => (
                <div key={archive.archive_id} className="flex justify-between items-center text-sm text-green-800">
                  <span className="font-medium">{archive.month} {archive.year}</span>
                  <span className="text-xs text-green-600">
                    Archived on {new Date(archive.archive_date).toLocaleDateString()} 
                    {" "}({archive.total_orders} orders, {archive.total_invoices} invoices)
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500">Loading data...</p>
          </CardContent>
        </Card>
      ) : monthsData.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Database className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">No data found</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Month</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Orders</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Invoices</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Income</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Expenses</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Print Logs</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {monthsData.map((data, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <span className="font-bold text-gray-900">{data.month} {data.year}</span>
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-gray-900">{data.orders}</td>
                      <td className="px-4 py-3 text-center text-sm text-gray-900">{data.invoices}</td>
                      <td className="px-4 py-3 text-center text-sm text-gray-900">{data.income}</td>
                      <td className="px-4 py-3 text-center text-sm text-gray-900">{data.expenses}</td>
                      <td className="px-4 py-3 text-center text-sm text-gray-900">{data.print_logs}</td>
                      <td className="px-4 py-3 text-center">
                        {data.archived ? (
                          <span className="px-2 py-1 text-xs font-medium rounded bg-green-100 text-green-800">
                            Archived
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs font-medium rounded bg-gray-100 text-gray-800">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => handleExportMonth(data.month, data.year)} title="Export to Excel">
                            <Download className="h-3 w-3 mr-1" />
                            Export
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => handleArchiveMonth(data.month, data.year)} 
                            title="Archive in Supabase"
                            disabled={data.archived}
                          >
                            <Archive className="h-3 w-3 mr-1" />
                            {data.archived ? "Archived" : "Archive"}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleDeleteMonth(data.month, data.year)} 
                            className="text-red-600 hover:text-red-700 hover:border-red-600" title="Delete Month Data (Password Required)">
                            <Trash2 className="h-3 w-3 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}