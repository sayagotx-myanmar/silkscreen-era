"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

interface Customer {
  customer_id: string;
  name: string;
}

interface Design {
  design_id: string;
  design_name: string;
  version: number;
  parent_design_id: string | null;
}

export default function OrdersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [designs, setDesigns] = useState<Design[]>([]);
  const [filteredDesigns, setFilteredDesigns] = useState<Design[]>([]);

  const [designSearch, setDesignSearch] = useState("");

  const [showNewDesign, setShowNewDesign] = useState(false);
  const [newDesignName, setNewDesignName] = useState("");

  const [newOrder, setNewOrder] = useState({
    customer_id: "",
    design_id: "",
    qty: "",
    deliver_date: "",
    garment_type: "T-Shirt",
    remark: "",
    color_count: "1",
  });

  useEffect(() => {
    fetchCustomers();
    fetchDesigns();
  }, []);

  useEffect(() => {
    if (designSearch) {
      setFilteredDesigns(
        designs.filter((d) =>
          d.design_name.toLowerCase().includes(designSearch.toLowerCase())
        )
      );
    } else {
      setFilteredDesigns([]);
    }
  }, [designSearch, designs]);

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

  function selectDesign(design: Design) {
    setNewOrder({ ...newOrder, design_id: design.design_id });
    setDesignSearch(`${design.design_name} v${design.version}`);
    setFilteredDesigns([]);
  }

  async function handleCreateDesign() {
    if (!newDesignName.trim()) {
      alert("Design name is required");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("designs")
        .insert([
          {
            design_name: newDesignName,
            version: 1,
            parent_design_id: null,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setDesigns([...designs, data]);
      selectDesign(data);
      setShowNewDesign(false);
      setNewDesignName("");
      alert("Design created successfully!");
    } catch (error) {
      console.error("Error creating design:", error);
      alert("Failed to create design");
    }
  }

  async function handleCreateOrder(status: "Pending" | "Confirmed") {
    if (!newOrder.customer_id || !newOrder.design_id || !newOrder.qty) {
      alert("Please fill all required fields");
      return;
    }

    try {
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert([
          {
            customer_id: newOrder.customer_id,
            deliver_date: newOrder.deliver_date || null,
            status: status,
            garment_type: newOrder.garment_type,
            remark: newOrder.remark || null,
            color_count: parseInt(newOrder.color_count) || 1,
          },
        ])
        .select()
        .single();

      if (orderError) throw orderError;

      const { error: lineError } = await supabase
        .from("order_line_items")
        .insert([
          {
            order_id: order.order_id,
            design_id: newOrder.design_id,
            qty: parseInt(newOrder.qty),
          },
        ]);

      if (lineError) throw lineError;

      alert("Order created successfully!");

      setNewOrder({
        customer_id: "",
        design_id: "",
        qty: "",
        deliver_date: "",
        garment_type: "T-Shirt",
        remark: "",
        color_count: "1",
      });
      setDesignSearch("");
    } catch (error) {
      console.error("Error creating order:", error);
      alert("Failed to create order");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Order Intake</h1>
        <p className="text-gray-600 mt-1">Create new orders</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New Order</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Customer Dropdown */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Customer *
            </label>
            <select
              className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={newOrder.customer_id}
              onChange={(e) => setNewOrder({ ...newOrder, customer_id: e.target.value })}
            >
              <option value="">Select customer...</option>
              {customers.map((customer) => (
                <option key={customer.customer_id} value={customer.customer_id}>
                  {customer.name}
                </option>
              ))}
            </select>
          </div>

          {/* Design Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Design *
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search design..."
                value={designSearch}
                onChange={(e) => setDesignSearch(e.target.value)}
                className="pl-10"
              />
              {filteredDesigns.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                  {filteredDesigns.map((design) => (
                    <button
                      key={design.design_id}
                      onClick={() => selectDesign(design)}
                      className="w-full text-left px-4 py-2 hover:bg-gray-100"
                    >
                      {design.design_name} v{design.version}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowNewDesign(!showNewDesign)}
              className="mt-2"
            >
              {showNewDesign ? "Cancel" : "+ New Design"}
            </Button>
          </div>

          {/* New Design Form */}
          {showNewDesign && (
            <div className="p-4 border rounded-md bg-gray-50">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Design Name
              </label>
              <div className="flex gap-2">
                <Input
                  placeholder="Enter design name..."
                  value={newDesignName}
                  onChange={(e) => setNewDesignName(e.target.value)}
                />
                <Button onClick={handleCreateDesign}>Create</Button>
              </div>
            </div>
          )}

          {/* Quantity */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Quantity *
            </label>
            <Input
              type="number"
              min="1"
              placeholder="Enter quantity..."
              value={newOrder.qty}
              onChange={(e) => setNewOrder({ ...newOrder, qty: e.target.value })}
            />
          </div>

          {/* Color Count */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Color Count *
            </label>
            <Input
              type="number"
              min="1"
              placeholder="1"
              value={newOrder.color_count}
              onChange={(e) =>
                setNewOrder({ ...newOrder, color_count: e.target.value })
              }
            />
          </div>

          {/* Delivery Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Delivery Date (Optional)
            </label>
            <Input
              type="date"
              value={newOrder.deliver_date}
              onChange={(e) =>
                setNewOrder({ ...newOrder, deliver_date: e.target.value })
              }
            />
          </div>

          {/* Garment Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Garment Type
            </label>
            <select
              className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={newOrder.garment_type}
              onChange={(e) =>
                setNewOrder({ ...newOrder, garment_type: e.target.value })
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

          {/* Remark */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Remark (Optional)
            </label>
            <Input
              placeholder="Special instructions or notes..."
              value={newOrder.remark}
              onChange={(e) =>
                setNewOrder({ ...newOrder, remark: e.target.value })
              }
            />
          </div>

          {/* Submit Buttons */}
          <div className="flex gap-2">
            <Button 
              onClick={() => handleCreateOrder("Pending")} 
              variant="outline"
              className="flex-1"
            >
              Save as Pending
            </Button>
            <Button 
              onClick={() => handleCreateOrder("Confirmed")} 
              className="flex-1"
            >
              Create Order (Confirmed)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}