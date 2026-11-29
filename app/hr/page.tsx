"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Employee {
  employee_id: string;
  name: string;
  base_salary: number;
  carried_credit: number;
}

interface Claim {
  claim_id: string;
  employee_id: string;
  date: string;
  claim_type: string;
  amount: number;
  description: string | null;
}

export default function HRPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [currentMonth, setCurrentMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [loading, setLoading] = useState(true);

  // New claim form
  const [showNewClaim, setShowNewClaim] = useState(false);
  const [newClaim, setNewClaim] = useState({
    claim_type: "Advance",
    amount: "",
    description: "",
    date: new Date().toISOString().split("T")[0],
  });

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    if (selectedEmployee) {
      fetchClaims(selectedEmployee.employee_id);
    }
  }, [selectedEmployee, currentMonth]);

  async function fetchEmployees() {
    try {
      const { data, error } = await supabase
        .from("employee_master")
        .select("*")
        .order("name");

      if (error) throw error;
      setEmployees(data || []);
      if (data && data.length > 0) {
        setSelectedEmployee(data[0]);
      }
    } catch (error) {
      console.error("Error fetching employees:", error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchClaims(employeeId: string) {
    try {
      const startDate = `${currentMonth}-01`;
      const endDate = `${currentMonth}-31`;

      const { data, error } = await supabase
        .from("hr_claims_ledger")
        .select("*")
        .eq("employee_id", employeeId)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date", { ascending: false });

      if (error) throw error;
      setClaims(data || []);
    } catch (error) {
      console.error("Error fetching claims:", error);
    }
  }

  async function addClaim() {
    if (!selectedEmployee || !newClaim.amount) {
      alert("Please fill all required fields");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("hr_claims_ledger")
        .insert([
          {
            employee_id: selectedEmployee.employee_id,
            claim_type: newClaim.claim_type,
            amount: parseFloat(newClaim.amount),
            description: newClaim.description || null,
            date: newClaim.date,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setClaims([data, ...claims]);
      setShowNewClaim(false);
      setNewClaim({
        claim_type: "Advance",
        amount: "",
        description: "",
        date: new Date().toISOString().split("T")[0],
      });
    } catch (error) {
      console.error("Error adding claim:", error);
      alert("Failed to add claim");
    }
  }

  async function issueSalary() {
    if (!selectedEmployee) return;

    const confirmed = confirm(
      `Issue salary of $${calculateNetPay().toFixed(2)} to ${
        selectedEmployee.name
      }?`
    );

    if (!confirmed) return;

    try {
      // In a real system, you would:
      // 1. Create a salary payment record
      // 2. Update carried_credit if needed
      // 3. Mark claims as processed

      alert(
        `Salary issued successfully!\n\nEmployee: ${
          selectedEmployee.name
        }\nNet Pay: $${calculateNetPay().toFixed(2)}`
      );

      // For demo purposes, we'll just show the alert
      // In production, you'd have a salary_payments table
    } catch (error) {
      console.error("Error issuing salary:", error);
      alert("Failed to issue salary");
    }
  }

  function calculateNetPay(): number {
    if (!selectedEmployee) return 0;

    let netPay = selectedEmployee.base_salary;

    claims.forEach((claim) => {
      switch (claim.claim_type) {
        case "Bonus":
          netPay += claim.amount;
          break;
        case "Advance":
        case "Fine":
        case "Leave":
          netPay -= claim.amount;
          break;
      }
    });

    return netPay;
  }

  const totalAdvances = claims
    .filter((c) => c.claim_type === "Advance")
    .reduce((sum, c) => sum + c.amount, 0);

  const totalFines = claims
    .filter((c) => c.claim_type === "Fine")
    .reduce((sum, c) => sum + c.amount, 0);

  const totalBonuses = claims
    .filter((c) => c.claim_type === "Bonus")
    .reduce((sum, c) => sum + c.amount, 0);

  const totalLeave = claims
    .filter((c) => c.claim_type === "Leave")
    .reduce((sum, c) => sum + c.amount, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Loading HR data...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">HR / Payroll</h1>
        <p className="text-gray-600 mt-1">Manage employee payroll and claims</p>
      </div>

      {/* Employee Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Employee</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {employees.map((employee) => (
              <button
                key={employee.employee_id}
                onClick={() => setSelectedEmployee(employee)}
                className={`p-4 border rounded-md text-left transition-colors ${
                  selectedEmployee?.employee_id === employee.employee_id
                    ? "bg-primary text-primary-foreground border-primary"
                    : "hover:bg-gray-50"
                }`}
              >
                <p className="font-medium">{employee.name}</p>
                <p className="text-sm opacity-80">
                  Base: ${employee.base_salary.toFixed(2)}
                </p>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {selectedEmployee && (
        <>
          {/* Month Selector & Actions */}
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <label className="text-sm font-medium text-gray-700">
                    Month:
                  </label>
                  <Input
                    type="month"
                    value={currentMonth}
                    onChange={(e) => setCurrentMonth(e.target.value)}
                    className="w-48"
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowNewClaim(!showNewClaim)}
                  >
                    {showNewClaim ? "Cancel" : "Add Claim"}
                  </Button>
                  <Button onClick={issueSalary}>Issue Salary</Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* New Claim Form */}
          {showNewClaim && (
            <Card>
              <CardHeader>
                <CardTitle>Add New Claim</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Claim Type *
                  </label>
                  <select
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={newClaim.claim_type}
                    onChange={(e) =>
                      setNewClaim({ ...newClaim, claim_type: e.target.value })
                    }
                  >
                    <option value="Advance">Advance</option>
                    <option value="Leave">Leave</option>
                    <option value="Fine">Fine</option>
                    <option value="Bonus">Bonus</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date *
                  </label>
                  <Input
                    type="date"
                    value={newClaim.date}
                    onChange={(e) =>
                      setNewClaim({ ...newClaim, date: e.target.value })
                    }
                  />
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
                    value={newClaim.amount}
                    onChange={(e) =>
                      setNewClaim({ ...newClaim, amount: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <Input
                    placeholder="Optional notes..."
                    value={newClaim.description}
                    onChange={(e) =>
                      setNewClaim({ ...newClaim, description: e.target.value })
                    }
                  />
                </div>

                <Button onClick={addClaim} className="w-full">
                  Add Claim
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Summary Cards */}
          <div className="grid gap-4 md:grid-cols-5">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Base Salary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold">
                  ${selectedEmployee.base_salary.toFixed(2)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-green-600">
                  Bonuses
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-green-600">
                  +${totalBonuses.toFixed(2)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-red-600">
                  Advances
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-red-600">
                  -${totalAdvances.toFixed(2)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-red-600">
                  Fines
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-red-600">
                  -${totalFines.toFixed(2)}
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-primary">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-primary">
                  Net Pay
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-primary">
                  ${calculateNetPay().toFixed(2)}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Claims Ledger */}
          <Card>
            <CardHeader>
              <CardTitle>Claims Ledger - {currentMonth}</CardTitle>
            </CardHeader>
            <CardContent>
              {claims.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-8">
                  No claims for this month
                </p>
              ) : (
                <div className="space-y-2">
                  {claims.map((claim) => (
                    <div
                      key={claim.claim_id}
                      className={`flex items-center justify-between p-3 rounded-md ${
                        claim.claim_type === "Bonus"
                          ? "bg-green-50"
                          : "bg-red-50"
                      }`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-1 text-xs font-medium rounded ${
                              claim.claim_type === "Bonus"
                                ? "bg-green-200 text-green-800"
                                : "bg-red-200 text-red-800"
                            }`}
                          >
                            {claim.claim_type}
                          </span>
                          <span className="text-sm text-gray-600">
                            {new Date(claim.date).toLocaleDateString()}
                          </span>
                        </div>
                        {claim.description && (
                          <p className="text-sm text-gray-700 mt-1">
                            {claim.description}
                          </p>
                        )}
                      </div>
                      <div
                        className={`text-lg font-bold ${
                          claim.claim_type === "Bonus"
                            ? "text-green-700"
                            : "text-red-700"
                        }`}
                      >
                        {claim.claim_type === "Bonus" ? "+" : "-"}$
                        {claim.amount.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
