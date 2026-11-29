"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Package, Edit, AlertCircle } from "lucide-react";

interface InkItem {
  ink_id: string;
  color_name: string;
  manual_stock_level: number;
  alert_limit: number;
  last_checked: string;
}

export default function InventoryPage() {
  const [inventory, setInventory] = useState<InkItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState({
    manual_stock_level: "",
    alert_limit: "",
  });
  const [loading, setLoading] = useState(true);
  const [showNewItem, setShowNewItem] = useState(false);
  const [newItem, setNewItem] = useState({
    color_name: "",
    manual_stock_level: "",
    alert_limit: "",
  });

  useEffect(() => {
    fetchInventory();
  }, []);

  async function fetchInventory() {
    try {
      const { data, error } = await supabase
        .from("ink_inventory")
        .select("*")
        .order("color_name");

      if (error) throw error;
      setInventory(data || []);
    } catch (error) {
      console.error("Error fetching inventory:", error);
    } finally {
      setLoading(false);
    }
  }

  function startEditing(item: InkItem) {
    setEditingId(item.ink_id);
    setEditValues({
      manual_stock_level: item.manual_stock_level.toString(),
      alert_limit: item.alert_limit.toString(),
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditValues({
      manual_stock_level: "",
      alert_limit: "",
    });
  }

  async function saveEdit(inkId: string) {
    try {
      const { error } = await supabase
        .from("ink_inventory")
        .update({
          manual_stock_level: parseFloat(editValues.manual_stock_level),
          alert_limit: parseFloat(editValues.alert_limit),
          last_checked: new Date().toISOString(),
        })
        .eq("ink_id", inkId);

      if (error) throw error;

      // Update local state
      setInventory(
        inventory.map((item) =>
          item.ink_id === inkId
            ? {
                ...item,
                manual_stock_level: parseFloat(editValues.manual_stock_level),
                alert_limit: parseFloat(editValues.alert_limit),
                last_checked: new Date().toISOString(),
              }
            : item
        )
      );

      setEditingId(null);
    } catch (error) {
      console.error("Error updating inventory:", error);
      alert("Failed to update inventory");
    }
  }

  async function addNewItem() {
    if (
      !newItem.color_name ||
      !newItem.manual_stock_level ||
      !newItem.alert_limit
    ) {
      alert("Please fill all fields");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("ink_inventory")
        .insert([
          {
            color_name: newItem.color_name,
            manual_stock_level: parseFloat(newItem.manual_stock_level),
            alert_limit: parseFloat(newItem.alert_limit),
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setInventory([...inventory, data]);
      setShowNewItem(false);
      setNewItem({
        color_name: "",
        manual_stock_level: "",
        alert_limit: "",
      });
    } catch (error) {
      console.error("Error adding inventory item:", error);
      alert("Failed to add inventory item");
    }
  }

  const lowStockItems = inventory.filter(
    (item) => item.manual_stock_level < item.alert_limit
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Loading inventory...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Ink Inventory</h1>
          <p className="text-gray-600 mt-1">Manage ink stock levels</p>
        </div>
        <Button onClick={() => setShowNewItem(!showNewItem)}>
          {showNewItem ? "Cancel" : "Add Ink Color"}
        </Button>
      </div>

      {/* Alert Summary */}
      {lowStockItems.length > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="py-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-600" />
              <span className="font-medium text-red-900">
                {lowStockItems.length} ink color{lowStockItems.length !== 1 ? "s" : ""}{" "}
                below alert limit
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add New Item Form */}
      {showNewItem && (
        <Card>
          <CardHeader>
            <CardTitle>Add New Ink Color</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Color Name *
              </label>
              <Input
                placeholder="e.g., Red, Blue, Yellow"
                value={newItem.color_name}
                onChange={(e) =>
                  setNewItem({ ...newItem, color_name: e.target.value })
                }
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current Stock Level *
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={newItem.manual_stock_level}
                  onChange={(e) =>
                    setNewItem({
                      ...newItem,
                      manual_stock_level: e.target.value,
                    })
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Alert Limit *
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={newItem.alert_limit}
                  onChange={(e) =>
                    setNewItem({ ...newItem, alert_limit: e.target.value })
                  }
                />
              </div>
            </div>

            <Button onClick={addNewItem} className="w-full">
              Add Ink Color
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Inventory List */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {inventory.map((item) => {
          const isLowStock = item.manual_stock_level < item.alert_limit;
          const isEditing = editingId === item.ink_id;

          return (
            <Card
              key={item.ink_id}
              className={isLowStock ? "border-red-300 bg-red-50" : ""}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Package
                      className={`h-5 w-5 ${
                        isLowStock ? "text-red-600" : "text-gray-600"
                      }`}
                    />
                    {item.color_name}
                  </CardTitle>
                  {!isEditing && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditing(item)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {isEditing ? (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Current Stock
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editValues.manual_stock_level}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            manual_stock_level: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Alert Limit
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editValues.alert_limit}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            alert_limit: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="flex gap-2">
                      <Button
                        onClick={() => saveEdit(item.ink_id)}
                        size="sm"
                        className="flex-1"
                      >
                        Save
                      </Button>
                      <Button
                        variant="outline"
                        onClick={cancelEditing}
                        size="sm"
                        className="flex-1"
                      >
                        Cancel
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-xs text-gray-600">Current Stock</p>
                      <p
                        className={`text-2xl font-bold ${
                          isLowStock ? "text-red-600" : "text-gray-900"
                        }`}
                      >
                        {item.manual_stock_level}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-600">Alert Limit</p>
                      <p className="text-lg font-medium text-gray-700">
                        {item.alert_limit}
                      </p>
                    </div>

                    {isLowStock && (
                      <div className="pt-2 border-t border-red-200">
                        <p className="text-xs text-red-700 font-medium">
                          ⚠️ Below alert limit!
                        </p>
                      </div>
                    )}

                    <div className="pt-2 border-t">
                      <p className="text-xs text-gray-500">
                        Last checked:{" "}
                        {new Date(item.last_checked).toLocaleDateString()}
                      </p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {inventory.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500">No inventory items yet</p>
            <p className="text-sm text-gray-400 mt-1">
              Click "Add Ink Color" to get started
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
