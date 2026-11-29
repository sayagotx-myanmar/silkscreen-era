"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, TrendingUp, TrendingDown, DollarSign, Trash2 } from "lucide-react";

interface Income {
  income_id: string;
  income_type: string;
  amount: number;
  description: string;
  income_date: string;
  customers?: {
    name: string;
  };
}

interface Expense {
  expense_id: string;
  expense_type: string;
  amount: number;
  description: string;
  expense_date: string;
}

interface Customer {
  customer_id: string;
  name: string;
}

export default function IncomeExpensesPage() {
  const [activeTab, setActiveTab] = useState<"income" | "expenses">("income");
  const [showAddForm, setShowAddForm] = useState(false);

  const [incomes, setIncomes] = useState<Income[]>([]);
  const [incomeForm, setIncomeForm] = useState({
    income_type: "customer",
    customer_id: "",
    amount: "",
    description: "",
    income_date: new Date().toISOString().split("T")[0],
  });

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expenseForm, setExpenseForm] = useState({
    expense_type: "factory",
    amount: "",
    description: "",
    expense_date: new Date().toISOString().split("T")[0],
  });

  const [customers, setCustomers] = useState<Customer[]>([]);

  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpenses, setTotalExpenses] = useState(0);

  useEffect(() => {
    fetchIncomes();
    fetchExpenses();
    fetchCustomers();
  }, []);

  useEffect(() => {
    const income = incomes.reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0);
    const expense = expenses.reduce((sum, item) => sum + parseFloat(item.amount.toString()), 0);
    setTotalIncome(income);
    setTotalExpenses(expense);
  }, [incomes, expenses]);

  async function fetchIncomes() {
    const { data, error } = await supabase
      .from("income")
      .select(`
        *,
        customers (name)
      `)
      .order("income_date", { ascending: false });

    if (!error && data) {
      setIncomes(data);
    }
  }

  async function fetchExpenses() {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .order("expense_date", { ascending: false });

    if (!error && data) {
      setExpenses(data);
    }
  }

  async function fetchCustomers() {
    const { data } = await supabase
      .from("customers")
      .select("customer_id, name")
      .order("name");

    if (data) setCustomers(data);
  }

  async function handleAddIncome() {
    if (!incomeForm.amount || parseFloat(incomeForm.amount) <= 0) {
      alert("Please enter a valid amount");
      return;
    }

    if (incomeForm.income_type === "customer" && !incomeForm.customer_id) {
      alert("Please select a customer");
      return;
    }

    if (incomeForm.income_type === "other" && !incomeForm.description.trim()) {
      alert("Please enter a description for other income");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("income")
        .insert([
          {
            income_type: incomeForm.income_type,
            customer_id: incomeForm.income_type === "customer" ? incomeForm.customer_id : null,
            amount: parseFloat(incomeForm.amount),
            description: incomeForm.description || null,
            income_date: incomeForm.income_date,
          },
        ])
        .select(`
          *,
          customers (name)
        `)
        .single();

      if (error) throw error;

      setIncomes([data, ...incomes]);
      setIncomeForm({
        income_type: "customer",
        customer_id: "",
        amount: "",
        description: "",
        income_date: new Date().toISOString().split("T")[0],
      });
      setShowAddForm(false);
      alert("Income added successfully!");
    } catch (error) {
      console.error("Error adding income:", error);
      alert("Failed to add income");
    }
  }

  async function handleAddExpense() {
    if (!expenseForm.amount || parseFloat(expenseForm.amount) <= 0) {
      alert("Please enter a valid amount");
      return;
    }

    if (!expenseForm.description.trim()) {
      alert("Please enter a description");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("expenses")
        .insert([
          {
            expense_type: expenseForm.expense_type,
            amount: parseFloat(expenseForm.amount),
            description: expenseForm.description,
            expense_date: expenseForm.expense_date,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setExpenses([data, ...expenses]);
      setExpenseForm({
        expense_type: "factory",
        amount: "",
        description: "",
        expense_date: new Date().toISOString().split("T")[0],
      });
      setShowAddForm(false);
      alert("Expense added successfully!");
    } catch (error) {
      console.error("Error adding expense:", error);
      alert("Failed to add expense");
    }
  }

  async function handleDeleteIncome(incomeId: string) {
    if (!confirm("Are you sure you want to delete this income entry?")) return;

    try {
      const { error } = await supabase
        .from("income")
        .delete()
        .eq("income_id", incomeId);

      if (error) throw error;

      setIncomes(incomes.filter((i) => i.income_id !== incomeId));
      alert("Income deleted successfully!");
    } catch (error) {
      console.error("Error deleting income:", error);
      alert("Failed to delete income");
    }
  }

  async function handleDeleteExpense(expenseId: string) {
    if (!confirm("Are you sure you want to delete this expense entry?")) return;

    try {
      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("expense_id", expenseId);

      if (error) throw error;

      setExpenses(expenses.filter((e) => e.expense_id !== expenseId));
      alert("Expense deleted successfully!");
    } catch (error) {
      console.error("Error deleting expense:", error);
      alert("Failed to delete expense");
    }
  }

  const netProfit = totalIncome - totalExpenses;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Income & Expenses</h1>
          <p className="text-gray-600 mt-1">Track income and expenses</p>
        </div>
        <Button onClick={() => setShowAddForm(!showAddForm)}>
          {showAddForm ? "Cancel" : <><Plus className="h-4 w-4 mr-2" />Add Entry</>}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Total Income
            </CardTitle>
            <TrendingUp className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              ${totalIncome.toFixed(2)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Total Expenses
            </CardTitle>
            <TrendingDown className="h-5 w-5 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">
              ${totalExpenses.toFixed(2)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              Net Profit
            </CardTitle>
            <DollarSign className="h-5 w-5 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold ${netProfit >= 0 ? "text-blue-600" : "text-red-600"}`}>
              ${netProfit.toFixed(2)}
            </div>
          </CardContent>
        </Card>
      </div>

      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>
              Add New {activeTab === "income" ? "Income" : "Expense"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeTab === "income" ? (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Income Type *
                  </label>
                  <select
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={incomeForm.income_type}
                    onChange={(e) =>
                      setIncomeForm({ ...incomeForm, income_type: e.target.value })
                    }
                  >
                    <option value="customer">From Customer</option>
                    <option value="other">Other Income</option>
                  </select>
                </div>

                {incomeForm.income_type === "customer" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Customer *
                    </label>
                    <select
                      className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={incomeForm.customer_id}
                      onChange={(e) =>
                        setIncomeForm({ ...incomeForm, customer_id: e.target.value })
                      }
                    >
                      <option value="">Select customer...</option>
                      {customers.map((customer) => (
                        <option key={customer.customer_id} value={customer.customer_id}>
                          {customer.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Amount *
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={incomeForm.amount}
                    onChange={(e) =>
                      setIncomeForm({ ...incomeForm, amount: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description {incomeForm.income_type === "other" && "*"}
                  </label>
                  <Input
                    placeholder="Enter description..."
                    value={incomeForm.description}
                    onChange={(e) =>
                      setIncomeForm({ ...incomeForm, description: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date *
                  </label>
                  <Input
                    type="date"
                    value={incomeForm.income_date}
                    onChange={(e) =>
                      setIncomeForm({ ...incomeForm, income_date: e.target.value })
                    }
                  />
                </div>

                <Button onClick={handleAddIncome} className="w-full">
                  Add Income
                </Button>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Expense Type *
                  </label>
                  <select
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={expenseForm.expense_type}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, expense_type: e.target.value })
                    }
                  >
                    <option value="factory">Factory</option>
                    <option value="personal">Personal</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Amount *
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={expenseForm.amount}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, amount: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description *
                  </label>
                  <Input
                    placeholder="Enter description..."
                    value={expenseForm.description}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, description: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date *
                  </label>
                  <Input
                    type="date"
                    value={expenseForm.expense_date}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, expense_date: e.target.value })
                    }
                  />
                </div>

                <Button onClick={handleAddExpense} className="w-full">
                  Add Expense
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex gap-2 border-b">
        <button
          onClick={() => setActiveTab("income")}
          className={`px-4 py-2 font-medium ${
            activeTab === "income"
              ? "border-b-2 border-blue-600 text-blue-600"
              : "text-gray-600"
          }`}
        >
          Income
        </button>
        <button
          onClick={() => setActiveTab("expenses")}
          className={`px-4 py-2 font-medium ${
            activeTab === "expenses"
              ? "border-b-2 border-blue-600 text-blue-600"
              : "text-gray-600"
          }`}
        >
          Expenses
        </button>
      </div>

      {activeTab === "income" && (
        <div className="space-y-3">
          {incomes.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-gray-500">No income entries yet</p>
              </CardContent>
            </Card>
          ) : (
            incomes.map((income) => (
              <Card key={income.income_id}>
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-1 text-xs font-medium rounded ${
                          income.income_type === "customer"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-purple-100 text-purple-800"
                        }`}>
                          {income.income_type === "customer" ? "Customer" : "Other"}
                        </span>
                        {income.customers && (
                          <span className="text-sm font-medium">{income.customers.name}</span>
                        )}
                      </div>
                      {income.description && (
                        <p className="text-sm text-gray-600">{income.description}</p>
                      )}
                      <p className="text-xs text-gray-500 mt-1">
                        {new Date(income.income_date).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-green-600">
                        ${parseFloat(income.amount.toString()).toFixed(2)}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteIncome(income.income_id)}
                        className="text-red-600 hover:text-red-700 mt-2"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === "expenses" && (
        <div className="space-y-3">
          {expenses.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-gray-500">No expense entries yet</p>
              </CardContent>
            </Card>
          ) : (
            expenses.map((expense) => (
              <Card key={expense.expense_id}>
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-1 text-xs font-medium rounded ${
                          expense.expense_type === "factory"
                            ? "bg-orange-100 text-orange-800"
                            : expense.expense_type === "personal"
                            ? "bg-pink-100 text-pink-800"
                            : "bg-gray-100 text-gray-800"
                        }`}>
                          {expense.expense_type.charAt(0).toUpperCase() + expense.expense_type.slice(1)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-900 font-medium">{expense.description}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {new Date(expense.expense_date).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-red-600">
                        ${parseFloat(expense.amount.toString()).toFixed(2)}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteExpense(expense.expense_id)}
                        className="text-red-600 hover:text-red-700 mt-2"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}