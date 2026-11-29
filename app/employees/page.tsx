"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Edit, Trash2, Plus, X, DollarSign } from "lucide-react";

interface Employee {
  employee_id: string;
  name: string;
  base_salary: number;
  carried_credit: number;
  created_at: string;
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    base_salary: "",
    carried_credit: "0",
  });

  useEffect(() => {
    fetchEmployees();
  }, []);

  async function fetchEmployees() {
    try {
      const { data, error } = await supabase
        .from("employee_master")
        .select("*")
        .order("name");

      if (error) throw error;
      setEmployees(data || []);
    } catch (error) {
      console.error("Error fetching employees:", error);
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setFormData({ name: "", base_salary: "", carried_credit: "0" });
    setShowAddForm(false);
    setEditingId(null);
  }

  async function handleAddEmployee() {
    if (!formData.name.trim() || !formData.base_salary) {
      alert("Employee name and base salary are required");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("employee_master")
        .insert([
          {
            name: formData.name,
            base_salary: parseFloat(formData.base_salary),
            carried_credit: parseFloat(formData.carried_credit) || 0,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setEmployees([...employees, data]);
      resetForm();
      alert("Employee added successfully!");
    } catch (error) {
      console.error("Error adding employee:", error);
      alert("Failed to add employee");
    }
  }

  async function handleUpdateEmployee() {
    if (!formData.name.trim() || !formData.base_salary || !editingId) {
      alert("Employee name and base salary are required");
      return;
    }

    try {
      const { error } = await supabase
        .from("employee_master")
        .update({
          name: formData.name,
          base_salary: parseFloat(formData.base_salary),
          carried_credit: parseFloat(formData.carried_credit) || 0,
        })
        .eq("employee_id", editingId);

      if (error) throw error;

      setEmployees(
        employees.map((employee) =>
          employee.employee_id === editingId
            ? {
                ...employee,
                name: formData.name,
                base_salary: parseFloat(formData.base_salary),
                carried_credit: parseFloat(formData.carried_credit) || 0,
              }
            : employee
        )
      );
      resetForm();
      alert("Employee updated successfully!");
    } catch (error) {
      console.error("Error updating employee:", error);
      alert("Failed to update employee");
    }
  }

  async function handleDeleteEmployee(employeeId: string, employeeName: string) {
    const confirmed = confirm(
      `Are you sure you want to delete "${employeeName}"?\n\nThis will also delete all payroll records associated with this employee.`
    );

    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from("employee_master")
        .delete()
        .eq("employee_id", employeeId);

      if (error) throw error;

      setEmployees(employees.filter((e) => e.employee_id !== employeeId));
      alert("Employee deleted successfully!");
    } catch (error) {
      console.error("Error deleting employee:", error);
      alert("Failed to delete employee");
    }
  }

  function startEditing(employee: Employee) {
    setEditingId(employee.employee_id);
    setFormData({
      name: employee.name,
      base_salary: employee.base_salary.toString(),
      carried_credit: employee.carried_credit.toString(),
    });
    setShowAddForm(true);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Loading employees...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Employees</h1>
          <p className="text-gray-600 mt-1">Manage your employee database</p>
        </div>
        <Button
          onClick={() => {
            if (showAddForm) {
              resetForm();
            } else {
              setShowAddForm(true);
            }
          }}
        >
          {showAddForm ? (
            <>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 mr-2" />
              Add Employee
            </>
          )}
        </Button>
      </div>

      {/* Add/Edit Form */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>
              {editingId ? "Edit Employee" : "Add New Employee"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Employee Name *
              </label>
              <Input
                placeholder="e.g., John Doe"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Base Salary *
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g., 3000.00"
                value={formData.base_salary}
                onChange={(e) =>
                  setFormData({ ...formData, base_salary: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Carried Credit (Optional)
              </label>
              <Input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={formData.carried_credit}
                onChange={(e) =>
                  setFormData({ ...formData, carried_credit: e.target.value })
                }
              />
            </div>

            <div className="flex gap-2">
              <Button
                onClick={editingId ? handleUpdateEmployee : handleAddEmployee}
                className="flex-1"
              >
                {editingId ? "Update Employee" : "Add Employee"}
              </Button>
              <Button variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Employee List */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {employees.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="py-12 text-center">
              <p className="text-gray-500">No employees yet</p>
              <p className="text-sm text-gray-400 mt-1">
                Click "Add Employee" to get started
              </p>
            </CardContent>
          </Card>
        ) : (
          employees.map((employee) => (
            <Card key={employee.employee_id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg">{employee.name}</CardTitle>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditing(employee)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        handleDeleteEmployee(employee.employee_id, employee.name)
                      }
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded-md">
                    <div>
                      <p className="text-xs text-gray-600">Base Salary</p>
                      <p className="text-lg font-bold text-green-700">
                        ${employee.base_salary.toFixed(2)}
                      </p>
                    </div>
                    <DollarSign className="h-6 w-6 text-green-600" />
                  </div>

                  {employee.carried_credit !== 0 && (
                    <div className="flex items-center justify-between p-3 bg-blue-50 rounded-md">
                      <div>
                        <p className="text-xs text-gray-600">Carried Credit</p>
                        <p className="text-sm font-medium text-blue-700">
                          ${employee.carried_credit.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t">
                    <p className="text-xs text-gray-500">
                      Added: {new Date(employee.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}