"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Edit, Trash2, Plus, X } from "lucide-react";

interface Customer {
  customer_id: string;
  name: string;
  contact_info: string;
  created_at: string;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    contact_info: "",
  });

  useEffect(() => {
    fetchCustomers();
  }, []);

  async function fetchCustomers() {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .order("name");

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      console.error("Error fetching customers:", error);
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setFormData({ name: "", contact_info: "" });
    setShowAddForm(false);
    setEditingId(null);
  }

  async function handleAddCustomer() {
    if (!formData.name.trim()) {
      alert("Customer name is required");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("customers")
        .insert([formData])
        .select()
        .single();

      if (error) throw error;

      setCustomers([...customers, data]);
      resetForm();
      alert("Customer added successfully!");
    } catch (error) {
      console.error("Error adding customer:", error);
      alert("Failed to add customer");
    }
  }

  async function handleUpdateCustomer() {
    if (!formData.name.trim() || !editingId) {
      alert("Customer name is required");
      return;
    }

    try {
      const { error } = await supabase
        .from("customers")
        .update(formData)
        .eq("customer_id", editingId);

      if (error) throw error;

      setCustomers(
        customers.map((customer) =>
          customer.customer_id === editingId
            ? { ...customer, ...formData }
            : customer
        )
      );
      resetForm();
      alert("Customer updated successfully!");
    } catch (error) {
      console.error("Error updating customer:", error);
      alert("Failed to update customer");
    }
  }

  async function handleDeleteCustomer(customerId: string, customerName: string) {
    const confirmed = confirm(
      `Are you sure you want to delete "${customerName}"?\n\nThis will also delete all orders associated with this customer.`
    );

    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from("customers")
        .delete()
        .eq("customer_id", customerId);

      if (error) throw error;

      setCustomers(customers.filter((c) => c.customer_id !== customerId));
      alert("Customer deleted successfully!");
    } catch (error) {
      console.error("Error deleting customer:", error);
      alert("Failed to delete customer");
    }
  }

  function startEditing(customer: Customer) {
    setEditingId(customer.customer_id);
    setFormData({
      name: customer.name,
      contact_info: customer.contact_info || "",
    });
    setShowAddForm(true);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Loading customers...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Customers</h1>
          <p className="text-gray-600 mt-1">Manage your customer database</p>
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
              Add Customer
            </>
          )}
        </Button>
      </div>

      {/* Add/Edit Form */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>
              {editingId ? "Edit Customer" : "Add New Customer"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Customer Name *
              </label>
              <Input
                placeholder="e.g., ABC Corporation"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Contact Information
              </label>
              <Input
                placeholder="e.g., email@example.com, +1234567890"
                value={formData.contact_info}
                onChange={(e) =>
                  setFormData({ ...formData, contact_info: e.target.value })
                }
              />
            </div>

            <div className="flex gap-2">
              <Button
                onClick={editingId ? handleUpdateCustomer : handleAddCustomer}
                className="flex-1"
              >
                {editingId ? "Update Customer" : "Add Customer"}
              </Button>
              <Button variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Customer List */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {customers.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="py-12 text-center">
              <p className="text-gray-500">No customers yet</p>
              <p className="text-sm text-gray-400 mt-1">
                Click "Add Customer" to get started
              </p>
            </CardContent>
          </Card>
        ) : (
          customers.map((customer) => (
            <Card key={customer.customer_id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg">{customer.name}</CardTitle>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditing(customer)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        handleDeleteCustomer(customer.customer_id, customer.name)
                      }
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div>
                    <p className="text-sm text-gray-600">Contact Info</p>
                    <p className="text-sm font-medium">
                      {customer.contact_info || "No contact info"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">
                      Added: {new Date(customer.created_at).toLocaleDateString()}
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